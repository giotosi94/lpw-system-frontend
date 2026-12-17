import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Edit2, Link2, Plus, Settings, Trash2, Upload } from 'lucide-react'
import api from '../../services/api'
import { useAllConfigurations } from '../../hooks/useConfigurations'
import { useAuth } from '../../context/AuthContext'
import MasterplanConfig from './MasterplanConfig'
import MasterplanEditor from './MasterplanEditor'
import MasterplanImport from './MasterplanImport'
import {
  ACTIONS_WIDTH_EDIT,
  ACTIONS_WIDTH_VIEW,
  anniDisponibili,
  clampWidth,
  clearStoredWidths,
  coloreStato,
  colonneVisibili,
  filtra,
  fitWidths,
  formatData,
  metaColonna,
  opzioniUniche,
  ordina,
  readStoredWidths,
  riepilogo,
  writeStoredWidths,
} from './masterplanUtils'
import { ColumnResizeHandle, PersonChip, StatoBadge, errorText } from './MasterplanUi'

const FILTRI_VUOTI = { q: '', pillar: '', stato: '', leader: '', anno: '', nascondiChiusi: false }
const MAX_TEAM_VISIBILE = 4
const VUOTO = <span className="text-gray-400">—</span>

function CellaProgetto({ collegamento }) {
  if (!collegamento) return VUOTO
  if (collegamento.trovato === false) {
    return <span className="text-xs text-red-700" title="Il progetto collegato non esiste più">{collegamento.numero || 'Progetto'} · non trovato</span>
  }
  const destinazione = collegamento.tipo === 'kaizen' ? `/kaizen/${collegamento.id}` : '/action-plan'
  return (
    <Link to={destinazione} title={collegamento.titolo} className="inline-flex max-w-full items-center gap-1 font-mono text-primary hover:underline">
      <Link2 size={13} aria-hidden="true" className="shrink-0" />
      <span className="truncate">{collegamento.numero}</span>
    </Link>
  )
}

function Cella({ colonna, riga, stati }) {
  switch (colonna.key) {
    case 'linea':
      return riga.linea ? <span className="break-words">{riga.linea}</span> : VUOTO
    case 'perdita':
      if (!riga.perdita && !riga.categoria_perdita) return VUOTO
      return (
        <div className="leading-tight">
          <div className="break-words">{riga.perdita || riga.categoria_perdita}</div>
          {riga.perdita && riga.categoria_perdita && <div className="mt-0.5 text-xs text-gray-500 break-words">{riga.categoria_perdita}</div>}
        </div>
      )
    case 'pillar':
      return riga.pillar_sigla ? (
        <span className="inline-flex items-center gap-1.5 font-semibold" title={riga.pillar_label || ''}>
          <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: riga.pillar_color || '#6b7280' }} aria-hidden="true" />
          {riga.pillar_sigla}
        </span>
      ) : VUOTO
    case 'nome':
      return <span title={riga.nome} className="font-medium break-words" style={{ display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{riga.nome}</span>
    case 'progetto':
      return <CellaProgetto collegamento={riga.collegamento} />
    case 'stato':
      return <StatoBadge label={riga.stato_effettivo} color={coloreStato(riga.stato_effettivo, stati)} automatico={riga.stato_da_collegamento} />
    case 'leader':
      return riga.leader ? <PersonChip name={riga.leader.name} /> : VUOTO
    case 'team': {
      const team = riga.team || []
      if (team.length === 0) return VUOTO
      return (
        <div className="flex flex-col gap-1">
          {team.slice(0, MAX_TEAM_VISIBILE).map(membro => <PersonChip key={membro.id} name={membro.name} size={20} />)}
          {team.length > MAX_TEAM_VISIBILE && <span className="text-xs text-gray-500" title={team.slice(MAX_TEAM_VISIBILE).map(membro => membro.name).join(', ')}>+{team.length - MAX_TEAM_VISIBILE} altri</span>}
        </div>
      )
    }
    case 'note':
      return riga.note ? <span className="text-xs text-gray-700 whitespace-pre-line break-words" style={{ display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden' }} title={riga.note}>{riga.note}</span> : VUOTO
    case 'apertura':
    case 'inizio':
    case 'fine':
      return formatData(riga[colonna.key]) || VUOTO
    default:
      return (riga.extra || {})[colonna.key] ? <span className="break-words">{riga.extra[colonna.key]}</span> : VUOTO
  }
}

export default function MasterplanTab() {
  const { isAdmin } = useAuth()
  const { configs } = useAllConfigurations()
  const [data, setData] = useState(null)
  const [linee, setLinee] = useState([])
  const [perdite, setPerdite] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [notice, setNotice] = useState('')
  const [filtri, setFiltri] = useState(FILTRI_VUOTI)
  const [sort, setSort] = useState(null)
  const [editMode, setEditMode] = useState(false)
  const [editor, setEditor] = useState(null)
  const [showConfig, setShowConfig] = useState(false)
  const [showImport, setShowImport] = useState(false)
  const [disponibile, setDisponibile] = useState(0)
  const [manuali, setManuali] = useState(() => readStoredWidths())
  const manualiRef = useRef(manuali)
  const observer = useRef(null)

  const wrapRef = useCallback(node => {
    if (observer.current) {
      observer.current.disconnect()
      observer.current = null
    }
    if (!node) return
    setDisponibile(node.clientWidth)
    if (typeof ResizeObserver !== 'undefined') {
      observer.current = new ResizeObserver(() => setDisponibile(node.clientWidth))
      observer.current.observe(node)
    }
  }, [])

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const res = await api.get('/masterplan/')
      setData(res.data)
    } catch (err) {
      setError(errorText(err, 'Impossibile caricare il Masterplan.'))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  useEffect(() => {
    api.get('/reparti/')
      .then(res => setLinee(opzioniUniche((res.data || []).flatMap(reparto => (reparto.linee || []).filter(linea => linea.attivo !== false).map(linea => linea.nome)))))
      .catch(() => setLinee([]))
    api.get('/configurazioni/?tipo=perdita_kaizen&attivo=true')
      .then(res => setPerdite(res.data || []))
      .catch(() => setPerdite([]))
  }, [])

  const stati = configs.stato_ap || []
  const categorie = configs.categorie_perdita || []
  const righe = data ? data.righe : []
  const colonne = useMemo(() => (data ? colonneVisibili(data.config) : []), [data])
  const anni = useMemo(() => anniDisponibili(righe), [righe])
  const visibili = useMemo(() => ordina(filtra(righe, filtri), sort), [righe, filtri, sort])
  const conteggi = riepilogo(visibili)
  const filtriAttivi = Boolean(filtri.q || filtri.pillar || filtri.stato || filtri.leader || filtri.anno || filtri.nascondiChiusi)
  const opzioniStato = useMemo(() => opzioniUniche([...stati.map(voce => voce.label), ...righe.map(riga => riga.stato_effettivo)]), [stati, righe])
  const opzioniLeader = useMemo(() => opzioniUniche(righe.map(riga => (riga.leader ? riga.leader.name : ''))).sort((a, b) => a.localeCompare(b, 'it')), [righe])
  const statoDefault = data ? data.meta.stato_iniziale : ''
  const statiEtichette = stati.map(voce => voce.label)

  useEffect(() => {
    if (filtri.anno && data && !anni.includes(filtri.anno)) setFiltri(corrente => ({ ...corrente, anno: '' }))
  }, [anni, data, filtri.anno])

  const azioniWidth = editMode ? ACTIONS_WIDTH_EDIT : ACTIONS_WIDTH_VIEW
  const fitted = useMemo(() => fitWidths(colonne, disponibile - azioniWidth), [colonne, disponibile, azioniWidth])
  const larghezza = key => manuali[key] ?? fitted[key] ?? metaColonna(key).width
  const larghezzaTabella = colonne.reduce((somma, colonna) => somma + larghezza(colonna.key), azioniWidth)

  function ridimensiona(key, valore, persisti) {
    const correnti = Object.fromEntries(colonne.map(colonna => [colonna.key, larghezza(colonna.key)]))
    const prossime = { ...manualiRef.current, ...correnti, [key]: clampWidth(key, valore) }
    manualiRef.current = prossime
    setManuali(prossime)
    if (persisti) writeStoredWidths(prossime)
  }

  function salvaLarghezze() {
    writeStoredWidths(manualiRef.current)
  }

  function ripristinaLarghezze() {
    clearStoredWidths()
    manualiRef.current = {}
    setManuali({})
  }

  function ordinaPer(key) {
    setSort(corrente => {
      if (!corrente || corrente.key !== key) return { key, dir: 'asc' }
      if (corrente.dir === 'asc') return { key, dir: 'desc' }
      return null
    })
  }

  async function salvaRiga(payload) {
    try {
      if (editor.riga) await api.put(`/masterplan/righe/${editor.riga._id}`, payload)
      else await api.post('/masterplan/righe', payload)
    } catch (err) {
      throw new Error(errorText(err, 'Salvataggio non riuscito. Riprova.'))
    }
    setEditor(null)
    setMessage('')
    setNotice('')
    await load()
    setNotice('Progetto salvato.')
  }

  async function eliminaRiga(riga) {
    if (!window.confirm(`Eliminare il progetto “${riga.nome}”?`)) return
    try {
      await api.delete(`/masterplan/righe/${riga._id}`)
      setMessage('')
      setNotice('')
      await load()
      setNotice('Progetto eliminato.')
    } catch (err) {
      setNotice('')
      setMessage(errorText(err, 'Eliminazione non riuscita.'))
    }
  }

  async function salvaConfig(colonneNuove) {
    try {
      await api.put('/masterplan/config', { colonne: colonneNuove })
    } catch (err) {
      throw new Error(errorText(err, 'Salvataggio non riuscito. Riprova.'))
    }
    setShowConfig(false)
    setSort(null)
    setNotice('')
    await load()
    setNotice('Colonne aggiornate.')
  }

  async function importazioneFinita(testo) {
    setShowImport(false)
    setMessage('')
    setNotice('')
    await load()
    setNotice(testo)
  }

  if (loading && !data) return <div className="lpw-card p-12 text-center text-gray-400">Caricamento Masterplan...</div>
  if (error && !data) {
    return (
      <div role="alert" className="lpw-card p-8 text-center space-y-3">
        <p className="text-sm text-red-700">{error}</p>
        <button type="button" onClick={load} className="px-4 py-2 border rounded-lg text-sm hover:bg-gray-50">Riprova</button>
      </div>
    )
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="search"
          value={filtri.q}
          onChange={event => setFiltri({ ...filtri, q: event.target.value })}
          placeholder="Cerca nei progetti..."
          aria-label="Cerca nei progetti"
          className="min-w-[14rem] flex-1 rounded-lg border border-warm-border bg-white px-3 py-2 text-sm"
        />
        <select value={filtri.pillar} onChange={event => setFiltri({ ...filtri, pillar: event.target.value })} aria-label="Filtra per pillar" className="rounded-lg border border-warm-border bg-white px-3 py-2 text-sm">
          <option value="">Tutti i pillar</option>
          {data.pillars.map(pilastro => <option key={pilastro._id} value={pilastro._id}>{pilastro.sigla}</option>)}
        </select>
        <select value={filtri.stato} onChange={event => setFiltri({ ...filtri, stato: event.target.value })} aria-label="Filtra per status" className="rounded-lg border border-warm-border bg-white px-3 py-2 text-sm">
          <option value="">Tutti gli status</option>
          {opzioniStato.map(nome => <option key={nome} value={nome}>{nome}</option>)}
        </select>
        <select value={filtri.leader} onChange={event => setFiltri({ ...filtri, leader: event.target.value })} aria-label="Filtra per leader" className="rounded-lg border border-warm-border bg-white px-3 py-2 text-sm">
          <option value="">Tutti i leader</option>
          {opzioniLeader.map(nome => <option key={nome} value={nome}>{nome}</option>)}
        </select>
        <select value={filtri.anno} onChange={event => setFiltri({ ...filtri, anno: event.target.value })} aria-label="Filtra per anno di apertura" className="rounded-lg border border-warm-border bg-white px-3 py-2 text-sm">
          <option value="">Tutti gli anni</option>
          {anni.map(anno => <option key={anno} value={anno}>Aperti nel {anno}</option>)}
        </select>
        <label className="inline-flex items-center gap-2 text-sm text-gray-700">
          <input type="checkbox" checked={filtri.nascondiChiusi} onChange={event => setFiltri({ ...filtri, nascondiChiusi: event.target.checked })} />
          Nascondi chiusi
        </label>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          {editMode && (
            <>
              <button type="button" onClick={() => setEditor({ riga: null })} className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-sm text-white hover:bg-primary-light">
                <Plus size={15} /> Nuovo progetto
              </button>
              <button type="button" onClick={() => setShowImport(true)} className="inline-flex items-center gap-1.5 rounded-lg border border-warm-border bg-white px-3 py-2 text-sm text-gray-700 hover:bg-gray-50">
                <Upload size={15} /> Importa da Excel
              </button>
              {isAdmin && (
                <button type="button" onClick={() => setShowConfig(true)} className="inline-flex items-center gap-1.5 rounded-lg border border-warm-border bg-white px-3 py-2 text-sm text-gray-700 hover:bg-gray-50">
                  <Settings size={15} /> Colonne
                </button>
              )}
            </>
          )}
          <button
            type="button"
            onClick={() => setEditMode(valore => !valore)}
            aria-pressed={editMode}
            className={`rounded-lg border px-3 py-2 text-sm ${editMode ? 'border-primary bg-primary text-white' : 'border-warm-border bg-white text-gray-700 hover:bg-gray-50'}`}
          >
            {editMode ? 'Fine modifica' : 'Modifica'}
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-gray-600">
        <span role="status">
          {conteggi.totale} {conteggi.totale === 1 ? 'progetto' : 'progetti'}
          {righe.length !== conteggi.totale && ` su ${righe.length}`} · {conteggi.aperti} aperti · {conteggi.chiusi} chiusi
        </span>
        <span className="flex items-center gap-3">
          {Object.keys(manuali).length > 0 && <button type="button" onClick={ripristinaLarghezze} className="text-primary hover:underline">Ripristina larghezze</button>}
          {filtriAttivi && <button type="button" onClick={() => setFiltri(FILTRI_VUOTI)} className="text-primary hover:underline">Azzera filtri</button>}
        </span>
      </div>

      {notice && <p role="status" className="text-sm text-green-700">{notice}</p>}
      {message && <p role="alert" className="text-sm text-red-700">{message}</p>}

      <div ref={wrapRef} className="lpw-card relative overflow-x-auto">
        <table className="text-sm" style={{ tableLayout: 'fixed', width: larghezzaTabella }}>
          <caption className="sr-only">Masterplan progetti</caption>
          <colgroup>
            {colonne.map(colonna => <col key={colonna.key} style={{ width: larghezza(colonna.key) }} />)}
            <col style={{ width: azioniWidth }} />
          </colgroup>
          <thead className="bg-background/70">
            <tr className="text-left text-gray-500 border-b border-warm-border">
              {colonne.map(colonna => {
                const attiva = sort && sort.key === colonna.key
                return (
                  <th key={colonna.key} aria-sort={attiva ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'} title={colonna.label} className="relative py-4 pl-3 pr-2 overflow-visible">
                    <button type="button" onClick={() => ordinaPer(colonna.key)} aria-label={`Ordina per ${colonna.label}`} className="block w-full pr-1 text-left font-semibold leading-tight">
                      {colonna.label}
                      <span aria-hidden="true" className={`ml-1 text-[10px] ${attiva ? 'text-primary' : 'text-gray-300'}`}>{attiva ? (sort.dir === 'asc' ? '▲' : '▼') : '↕'}</span>
                    </button>
                    <ColumnResizeHandle
                      label={colonna.label}
                      width={larghezza(colonna.key)}
                      min={metaColonna(colonna.key).min}
                      onResize={(valore, persisti) => ridimensiona(colonna.key, valore, persisti)}
                      onCommit={salvaLarghezze}
                      onReset={() => ridimensiona(colonna.key, fitted[colonna.key] ?? metaColonna(colonna.key).width, true)}
                    />
                  </th>
                )
              })}
              <th className="px-2 py-4"><span className="sr-only">Azioni</span></th>
            </tr>
          </thead>
          <tbody>
            {visibili.length === 0 && (
              <tr>
                <td colSpan={colonne.length + 1} className="px-3 py-10 text-center text-gray-500">
                  {righe.length === 0 ? 'Nessun progetto nel Masterplan. Premi “Modifica” per aggiungere il primo o importarli da Excel.' : 'Nessun progetto corrisponde ai filtri.'}
                </td>
              </tr>
            )}
            {visibili.map(riga => (
              <tr
                key={riga._id}
                onDoubleClick={event => { if (!event.target.closest('a, button, input, select, textarea')) setEditor({ riga }) }}
                className={`border-t border-warm-border align-top hover:bg-background/60 ${riga.chiuso ? 'text-gray-500' : ''}`}
              >
                {colonne.map(colonna => (
                  <td key={colonna.key} className="overflow-hidden px-3 py-3">
                    <Cella colonna={colonna} riga={riga} stati={stati} />
                  </td>
                ))}
                <td className="px-2 py-2 text-right whitespace-nowrap">
                  <button type="button" onClick={() => setEditor({ riga })} aria-label={`Modifica ${riga.nome}`} title="Modifica questo progetto (o doppio clic sulla riga)" className="rounded p-1.5 text-gray-600 hover:bg-gray-100"><Edit2 size={15} /></button>
                  {editMode && <button type="button" onClick={() => eliminaRiga(riga)} aria-label={`Elimina ${riga.nome}`} className="rounded p-1.5 text-red-600 hover:bg-red-50"><Trash2 size={15} /></button>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {editor && (
        <MasterplanEditor
          riga={editor.riga}
          config={data.config}
          pillars={data.pillars}
          stati={statiEtichette.length ? statiEtichette : opzioniStato}
          categorie={categorie}
          perdite={perdite}
          linee={linee}
          statoDefault={statoDefault}
          coloreStato={label => coloreStato(label, stati)}
          onClose={() => setEditor(null)}
          onSave={salvaRiga}
        />
      )}
      {showConfig && <MasterplanConfig config={data.config} onClose={() => setShowConfig(false)} onSave={salvaConfig} />}
      {showImport && (
        <MasterplanImport
          pillars={data.pillars}
          stati={statiEtichette.length ? statiEtichette : opzioniStato}
          statoIniziale={statoDefault}
          categorie={categorie}
          perdite={perdite}
          righeAttuali={righe.length}
          onClose={() => setShowImport(false)}
          onDone={importazioneFinita}
        />
      )}
    </div>
  )
}
