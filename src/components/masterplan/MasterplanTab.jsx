import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Edit2, Link2, Plus, Settings, Trash2 } from 'lucide-react'
import api from '../../services/api'
import { useAllConfigurations } from '../../hooks/useConfigurations'
import { useAuth } from '../../context/AuthContext'
import MasterplanConfig from './MasterplanConfig'
import MasterplanEditor from './MasterplanEditor'
import { LARGHEZZE, coloreStato, colonneVisibili, filtra, formatData, opzioniUniche, ordina, riepilogo } from './masterplanUtils'
import { PersonChip, StatoBadge, errorText } from './MasterplanUi'

const FILTRI_VUOTI = { q: '', pillar: '', stato: '', leader: '', nascondiChiusi: false }
const MAX_TEAM_VISIBILE = 4

function CellaProgetto({ collegamento }) {
  if (!collegamento) return <span className="text-gray-400">—</span>
  if (collegamento.trovato === false) {
    return <span className="text-xs text-red-700" title="Il progetto collegato non esiste più">{collegamento.numero || 'Progetto'} · non trovato</span>
  }
  const destinazione = collegamento.tipo === 'kaizen' ? `/kaizen/${collegamento.id}` : '/action-plan'
  return (
    <Link to={destinazione} title={collegamento.titolo} className="inline-flex items-center gap-1 font-mono text-primary hover:underline">
      <Link2 size={13} aria-hidden="true" />
      {collegamento.numero}
    </Link>
  )
}

function Cella({ colonna, riga, stati }) {
  switch (colonna.key) {
    case 'linea':
    case 'perdita':
      return riga[colonna.key] || <span className="text-gray-400">—</span>
    case 'pillar':
      return riga.pillar_sigla ? (
        <span className="inline-flex items-center gap-1.5 font-semibold" title={riga.pillar_label || ''}>
          <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: riga.pillar_color || '#6b7280' }} aria-hidden="true" />
          {riga.pillar_sigla}
        </span>
      ) : <span className="text-gray-400">—</span>
    case 'nome':
      return <span className="font-medium break-words">{riga.nome}</span>
    case 'progetto':
      return <CellaProgetto collegamento={riga.collegamento} />
    case 'stato':
      return <StatoBadge label={riga.stato_effettivo} color={coloreStato(riga.stato_effettivo, stati)} automatico={riga.stato_da_collegamento} />
    case 'leader':
      return riga.leader ? <PersonChip name={riga.leader.name} /> : <span className="text-gray-400">—</span>
    case 'team': {
      const team = riga.team || []
      if (team.length === 0) return <span className="text-gray-400">—</span>
      return (
        <div className="flex flex-col gap-1">
          {team.slice(0, MAX_TEAM_VISIBILE).map(membro => <PersonChip key={membro.id} name={membro.name} size={20} />)}
          {team.length > MAX_TEAM_VISIBILE && <span className="text-xs text-gray-500" title={team.slice(MAX_TEAM_VISIBILE).map(membro => membro.name).join(', ')}>+{team.length - MAX_TEAM_VISIBILE} altri</span>}
        </div>
      )
    }
    case 'note':
      return riga.note ? <span className="text-xs text-gray-700 whitespace-pre-line break-words" style={{ display: '-webkit-box', WebkitLineClamp: 4, WebkitBoxOrient: 'vertical', overflow: 'hidden' }} title={riga.note}>{riga.note}</span> : <span className="text-gray-400">—</span>
    case 'inizio':
    case 'fine':
      return formatData(riga[colonna.key]) || <span className="text-gray-400">—</span>
    default:
      return (riga.extra || {})[colonna.key] || <span className="text-gray-400">—</span>
  }
}

export default function MasterplanTab() {
  const { isAdmin } = useAuth()
  const { configs } = useAllConfigurations()
  const [data, setData] = useState(null)
  const [linee, setLinee] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [notice, setNotice] = useState('')
  const [filtri, setFiltri] = useState(FILTRI_VUOTI)
  const [sort, setSort] = useState(null)
  const [editor, setEditor] = useState(null)
  const [showConfig, setShowConfig] = useState(false)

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
  }, [])

  const stati = configs.stato_ap || []
  const perdite = useMemo(
    () => opzioniUniche([...(configs.categorie_perdita || []), ...(configs.perdita_kaizen || [])].map(voce => voce.label)),
    [configs],
  )
  const righe = data ? data.righe : []
  const visibili = useMemo(() => ordina(filtra(righe, filtri), sort), [righe, filtri, sort])
  const colonne = data ? colonneVisibili(data.config) : []
  const conteggi = riepilogo(visibili)
  const filtriAttivi = Boolean(filtri.q || filtri.pillar || filtri.stato || filtri.leader || filtri.nascondiChiusi)
  const opzioniStato = useMemo(() => opzioniUniche([...stati.map(voce => voce.label), ...righe.map(riga => riga.stato_effettivo)]), [stati, righe])
  const opzioniLeader = useMemo(() => opzioniUniche(righe.map(riga => (riga.leader ? riga.leader.name : ''))).sort((a, b) => a.localeCompare(b, 'it')), [righe])
  const statoDefault = data ? data.meta.stato_iniziale : ''
  const statiEtichette = stati.map(voce => voce.label)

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
    setNotice('Progetto salvato.')
    await load()
  }

  async function eliminaRiga(riga) {
    if (!window.confirm(`Eliminare il progetto “${riga.nome}”?`)) return
    try {
      await api.delete(`/masterplan/righe/${riga._id}`)
      setMessage('')
      setNotice('Progetto eliminato.')
      await load()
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
    setNotice('Colonne aggiornate.')
    await load()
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

  const larghezzaTotale = colonne.reduce((somma, colonna) => somma + (LARGHEZZE[colonna.key] || 180), 0) + 96

  return (
    <div className="lpw-card p-4 space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="search"
          value={filtri.q}
          onChange={event => setFiltri({ ...filtri, q: event.target.value })}
          placeholder="Cerca nei progetti..."
          aria-label="Cerca nei progetti"
          className="min-w-[14rem] flex-1 rounded-lg border px-3 py-2 text-sm"
        />
        <select value={filtri.pillar} onChange={event => setFiltri({ ...filtri, pillar: event.target.value })} aria-label="Filtra per pillar" className="rounded-lg border px-3 py-2 text-sm">
          <option value="">Tutti i pillar</option>
          {data.pillars.map(pilastro => <option key={pilastro._id} value={pilastro._id}>{pilastro.sigla}</option>)}
        </select>
        <select value={filtri.stato} onChange={event => setFiltri({ ...filtri, stato: event.target.value })} aria-label="Filtra per status" className="rounded-lg border px-3 py-2 text-sm">
          <option value="">Tutti gli status</option>
          {opzioniStato.map(nome => <option key={nome} value={nome}>{nome}</option>)}
        </select>
        <select value={filtri.leader} onChange={event => setFiltri({ ...filtri, leader: event.target.value })} aria-label="Filtra per leader" className="rounded-lg border px-3 py-2 text-sm">
          <option value="">Tutti i leader</option>
          {opzioniLeader.map(nome => <option key={nome} value={nome}>{nome}</option>)}
        </select>
        <label className="inline-flex items-center gap-2 text-sm text-gray-700">
          <input type="checkbox" checked={filtri.nascondiChiusi} onChange={event => setFiltri({ ...filtri, nascondiChiusi: event.target.checked })} />
          Nascondi chiusi
        </label>
        <div className="ml-auto flex items-center gap-2">
          {isAdmin && (
            <button type="button" onClick={() => setShowConfig(true)} className="inline-flex items-center gap-1.5 rounded-lg border border-warm-border bg-white px-3 py-2 text-sm text-gray-700 hover:bg-gray-50">
              <Settings size={15} /> Colonne
            </button>
          )}
          <button type="button" onClick={() => setEditor({ riga: null })} className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-sm text-white hover:bg-primary-light">
            <Plus size={15} /> Nuovo progetto
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-gray-600">
        <span role="status">
          {conteggi.totale} {conteggi.totale === 1 ? 'progetto' : 'progetti'}
          {righe.length !== conteggi.totale && ` su ${righe.length}`} · {conteggi.aperti} aperti · {conteggi.chiusi} chiusi
        </span>
        {filtriAttivi && <button type="button" onClick={() => setFiltri(FILTRI_VUOTI)} className="text-primary hover:underline">Azzera filtri</button>}
      </div>

      {notice && <p role="status" className="text-sm text-green-700">{notice}</p>}
      {message && <p role="alert" className="text-sm text-red-700">{message}</p>}

      <div className="max-h-[70vh] overflow-auto rounded-lg border border-warm-border" tabIndex={0} aria-label="Tabella dei progetti, scorre in orizzontale">
        <table className="text-sm" style={{ tableLayout: 'fixed', width: larghezzaTotale, minWidth: '100%' }}>
          <caption className="sr-only">Masterplan progetti</caption>
          <colgroup>
            {colonne.map(colonna => <col key={colonna.key} style={{ width: LARGHEZZE[colonna.key] || 180 }} />)}
            <col style={{ width: 96 }} />
          </colgroup>
          <thead className="sticky top-0 z-10 bg-gray-50">
            <tr className="text-left text-gray-600">
              {colonne.map(colonna => {
                const attiva = sort && sort.key === colonna.key
                return (
                  <th key={colonna.key} aria-sort={attiva ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'} className="border-b border-warm-border px-3 py-3 font-semibold">
                    <button type="button" onClick={() => ordinaPer(colonna.key)} aria-label={`Ordina per ${colonna.label}`} className="flex w-full items-center gap-1 text-left">
                      <span className="truncate">{colonna.label}</span>
                      <span aria-hidden="true" className={`shrink-0 text-[10px] ${attiva ? 'text-primary' : 'text-gray-300'}`}>{attiva ? (sort.dir === 'asc' ? '▲' : '▼') : '↕'}</span>
                    </button>
                  </th>
                )
              })}
              <th className="sticky right-0 border-b border-warm-border bg-gray-50 px-3 py-3"><span className="sr-only">Azioni</span></th>
            </tr>
          </thead>
          <tbody>
            {visibili.length === 0 && (
              <tr>
                <td colSpan={colonne.length + 1} className="px-3 py-10 text-center text-gray-500">
                  {righe.length === 0 ? 'Nessun progetto nel Masterplan. Premi “Nuovo progetto” per aggiungere il primo.' : 'Nessun progetto corrisponde ai filtri.'}
                </td>
              </tr>
            )}
            {visibili.map(riga => (
              <tr key={riga._id} className={`border-t border-warm-border bg-white align-top hover:bg-gray-50 ${riga.chiuso ? 'text-gray-500' : ''}`}>
                {colonne.map(colonna => (
                  <td key={colonna.key} className="overflow-hidden px-3 py-3">
                    <Cella colonna={colonna} riga={riga} stati={stati} />
                  </td>
                ))}
                <td className="sticky right-0 bg-inherit px-3 py-2 text-right whitespace-nowrap">
                  <button type="button" onClick={() => setEditor({ riga })} aria-label={`Modifica ${riga.nome}`} className="rounded p-1.5 text-gray-600 hover:bg-gray-100"><Edit2 size={15} /></button>
                  <button type="button" onClick={() => eliminaRiga(riga)} aria-label={`Elimina ${riga.nome}`} className="rounded p-1.5 text-red-600 hover:bg-red-50"><Trash2 size={15} /></button>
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
          perdite={perdite}
          linee={linee}
          statoDefault={statoDefault}
          coloreStato={label => coloreStato(label, stati)}
          onClose={() => setEditor(null)}
          onSave={salvaRiga}
        />
      )}
      {showConfig && <MasterplanConfig config={data.config} onClose={() => setShowConfig(false)} onSave={salvaConfig} />}
    </div>
  )
}
