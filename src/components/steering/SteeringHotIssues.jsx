import { useCallback, useEffect, useMemo, useState } from 'react'
import { Edit2, Plus, Trash2 } from 'lucide-react'
import api from '../../services/api'
import { PersonChip, errorText } from '../masterplan/MasterplanUi'
import SteeringIssueEditor from './SteeringIssueEditor'
import { PillarTag, TipoBadge } from './SteeringUi'
import { filtraIssue, formatData, issueToPayload, opzioniUniche, ordinaIssue, riepilogoIssue } from './steeringUtils'

const COLONNE = [
  { key: 'titolo', label: 'Hot issue', width: '34%' },
  { key: 'pillar', label: 'Pillar', width: 84 },
  { key: 'tipo', label: 'Tipo', width: 118 },
  { key: 'owner', label: 'Owner', width: '15%' },
  { key: 'scadenza', label: 'Scadenza', width: 108 },
  { key: 'stato', label: 'Stato', width: 96 },
  { key: 'collegamento', label: 'Collegato a', width: 112 },
]
const FILTRI_INIZIALI = { q: '', pillar: '', tipo: '', owner: '', stato: 'aperte' }
const VUOTO = <span className="text-gray-400">—</span>
const ETICHETTA_STATO = { aperta: 'Aperta', in_corso: 'In corso', chiusa: 'Chiusa' }

export default function SteeringHotIssues({ pillarFilter }) {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [notice, setNotice] = useState('')
  const [filtri, setFiltri] = useState({ ...FILTRI_INIZIALI, pillar: pillarFilter || '' })
  const [sort, setSort] = useState(null)
  const [editMode, setEditMode] = useState(false)
  const [editor, setEditor] = useState(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const res = await api.get('/steering/hot-issues')
      setData(res.data)
    } catch (err) {
      setError(errorText(err, 'Impossibile caricare le hot issues.'))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  const issue = data ? data.issue : []
  const visibili = useMemo(() => ordinaIssue(filtraIssue(issue, filtri), sort), [issue, filtri, sort])
  const conteggi = riepilogoIssue(visibili)
  const owners = useMemo(() => opzioniUniche(issue.map(voce => (voce.owner ? voce.owner.name : ''))).sort((a, b) => a.localeCompare(b, 'it')), [issue])
  const filtriAttivi = Boolean(filtri.q || filtri.pillar || filtri.tipo || filtri.owner || filtri.stato !== 'aperte')

  function ordinaPer(key) {
    setSort(corrente => {
      if (!corrente || corrente.key !== key) return { key, dir: 'asc' }
      if (corrente.dir === 'asc') return { key, dir: 'desc' }
      return null
    })
  }

  async function salva(payload) {
    try {
      if (editor.issue) await api.put(`/steering/hot-issues/${editor.issue._id}`, payload)
      else await api.post('/steering/hot-issues', payload)
    } catch (err) {
      throw new Error(errorText(err, 'Salvataggio non riuscito. Riprova.'))
    }
    setEditor(null)
    setMessage('')
    setNotice('')
    await load()
    setNotice('Hot issue salvata.')
  }

  async function cambiaStato(voce, stato) {
    try {
      await api.put(`/steering/hot-issues/${voce._id}`, issueToPayload(voce, stato))
      setMessage('')
      setNotice('')
      await load()
      setNotice(stato === 'chiusa' ? 'Hot issue chiusa.' : 'Hot issue riaperta.')
    } catch (err) {
      setNotice('')
      setMessage(errorText(err, 'Operazione non riuscita.'))
    }
  }

  async function elimina(voce) {
    if (!window.confirm(`Eliminare la hot issue “${voce.titolo}”?`)) return
    try {
      await api.delete(`/steering/hot-issues/${voce._id}`)
      setMessage('')
      setNotice('')
      await load()
      setNotice('Hot issue eliminata.')
    } catch (err) {
      setNotice('')
      setMessage(errorText(err, 'Eliminazione non riuscita.'))
    }
  }

  if (loading && !data) return <div className="lpw-card p-12 text-center text-gray-400">Caricamento hot issues...</div>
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
        <input type="search" value={filtri.q} onChange={event => setFiltri({ ...filtri, q: event.target.value })} placeholder="Cerca nelle hot issues..." aria-label="Cerca nelle hot issues" className="min-w-[14rem] flex-1 rounded-lg border border-warm-border bg-white px-3 py-2 text-sm" />
        <select value={filtri.pillar} onChange={event => setFiltri({ ...filtri, pillar: event.target.value })} aria-label="Filtra per pillar" className="rounded-lg border border-warm-border bg-white px-3 py-2 text-sm">
          <option value="">Tutti i pillar</option>
          <option value="__trasversali">Trasversali</option>
          {data.pillars.map(pilastro => <option key={pilastro._id} value={pilastro._id}>{pilastro.sigla}</option>)}
        </select>
        <select value={filtri.tipo} onChange={event => setFiltri({ ...filtri, tipo: event.target.value })} aria-label="Filtra per tipo" className="rounded-lg border border-warm-border bg-white px-3 py-2 text-sm">
          <option value="">Tutti i tipi</option>
          <option value="decisione">Da decidere</option>
          <option value="informativa">Informative</option>
        </select>
        <select value={filtri.owner} onChange={event => setFiltri({ ...filtri, owner: event.target.value })} aria-label="Filtra per owner" className="rounded-lg border border-warm-border bg-white px-3 py-2 text-sm">
          <option value="">Tutti gli owner</option>
          {owners.map(nome => <option key={nome} value={nome}>{nome}</option>)}
        </select>
        <select value={filtri.stato} onChange={event => setFiltri({ ...filtri, stato: event.target.value })} aria-label="Filtra per stato" className="rounded-lg border border-warm-border bg-white px-3 py-2 text-sm">
          <option value="aperte">Solo aperte</option>
          <option value="chiuse">Solo chiuse</option>
          <option value="tutte">Tutte</option>
        </select>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => setEditor({ issue: null })} className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-sm text-white hover:bg-primary-light"><Plus size={15} /> Nuova hot issue</button>
          <button type="button" onClick={() => setEditMode(valore => !valore)} aria-pressed={editMode} className={`rounded-lg border px-3 py-2 text-sm ${editMode ? 'border-primary bg-primary text-white' : 'border-warm-border bg-white text-gray-700 hover:bg-gray-50'}`}>{editMode ? 'Fine modifica' : 'Modifica'}</button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-gray-600">
        <span role="status">
          {conteggi.totale} {conteggi.totale === 1 ? 'hot issue' : 'hot issues'}{issue.length !== conteggi.totale && ` su ${issue.length}`} · {conteggi.aperte} aperte · {conteggi.decisioni} da decidere · {conteggi.scadute} {conteggi.scadute === 1 ? 'scaduta' : 'scadute'}
        </span>
        {filtriAttivi && <button type="button" onClick={() => setFiltri(FILTRI_INIZIALI)} className="text-primary hover:underline">Azzera filtri</button>}
      </div>

      {notice && <p role="status" className="text-sm text-green-700">{notice}</p>}
      {message && <p role="alert" className="text-sm text-red-700">{message}</p>}

      <div className="lpw-card relative overflow-x-auto">
        <table className="w-full text-sm" style={{ tableLayout: 'fixed', minWidth: 980 }}>
          <caption className="sr-only">Registro delle hot issues</caption>
          <colgroup>
            {COLONNE.map(colonna => <col key={colonna.key} style={{ width: colonna.width }} />)}
            <col style={{ width: editMode ? 150 : 118 }} />
          </colgroup>
          <thead className="bg-background/70">
            <tr className="text-left text-gray-500 border-b border-warm-border">
              {COLONNE.map(colonna => {
                const attiva = sort && sort.key === colonna.key
                return (
                  <th key={colonna.key} aria-sort={attiva ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'} className="px-3 py-4">
                    <button type="button" onClick={() => ordinaPer(colonna.key)} aria-label={`Ordina per ${colonna.label}`} className="block w-full text-left font-semibold leading-tight">
                      {colonna.label}
                      <span aria-hidden="true" className={`ml-1 text-[10px] ${attiva ? 'text-primary' : 'text-gray-300'}`}>{attiva ? (sort.dir === 'asc' ? '▲' : '▼') : '↕'}</span>
                    </button>
                  </th>
                )
              })}
              <th className="px-3 py-4"><span className="sr-only">Azioni</span></th>
            </tr>
          </thead>
          <tbody>
            {visibili.length === 0 && (
              <tr><td colSpan={COLONNE.length + 1} className="px-3 py-10 text-center text-gray-500">{issue.length === 0 ? 'Nessuna hot issue. Premi “Nuova hot issue” per aggiungere la prima.' : 'Nessuna hot issue corrisponde ai filtri.'}</td></tr>
            )}
            {visibili.map(voce => (
              <tr key={voce._id} onDoubleClick={event => { if (!event.target.closest('a, button, input, select, textarea')) setEditor({ issue: voce }) }} className={`border-t border-warm-border align-top hover:bg-background/60 ${voce.chiusa ? 'text-gray-500' : ''}`}>
                <td className="px-3 py-3">
                  <div className="font-medium break-words" style={{ display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }} title={voce.titolo}>{voce.titolo}</div>
                  {voce.descrizione && <div className="mt-0.5 text-xs text-gray-500 break-words" style={{ display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }} title={voce.descrizione}>{voce.descrizione}</div>}
                </td>
                <td className="px-3 py-3"><PillarTag sigla={voce.pillar_sigla} color={voce.pillar_color} label={voce.pillar_label} /></td>
                <td className="px-3 py-3"><TipoBadge tipo={voce.tipo} /></td>
                <td className="px-3 py-3">{voce.owner ? <PersonChip name={voce.owner.name} /> : VUOTO}</td>
                <td className="px-3 py-3 whitespace-nowrap">{voce.scadenza ? <span className={voce.scaduta ? 'font-semibold text-red-700' : ''} title={voce.scaduta ? 'Scaduta' : undefined}>{formatData(voce.scadenza)}</span> : VUOTO}</td>
                <td className="px-3 py-3 whitespace-nowrap">{ETICHETTA_STATO[voce.stato_effettivo] || voce.stato_effettivo}{voce.stato_da_collegamento && <span className="ml-1 text-[10px] uppercase text-gray-500" title="Chiusa dal progetto collegato">auto</span>}</td>
                <td className="px-3 py-3">{voce.collegamento ? <span className={`font-mono text-xs ${voce.collegamento.trovato === false ? 'text-red-700' : ''}`} title={voce.collegamento.trovato === false ? 'Il progetto collegato non esiste più' : voce.collegamento.titolo}>{voce.collegamento.numero || 'Progetto'}</span> : VUOTO}</td>
                <td className="px-2 py-2 text-right whitespace-nowrap">
                  <button type="button" onClick={() => setEditor({ issue: voce })} aria-label={`Modifica ${voce.titolo}`} title="Modifica (o doppio clic sulla riga)" className="rounded p-1.5 text-gray-600 hover:bg-gray-100"><Edit2 size={15} /></button>
                  {voce.chiusa
                    ? !voce.stato_da_collegamento && <button type="button" onClick={() => cambiaStato(voce, 'aperta')} aria-label={`Riapri ${voce.titolo}`} className="rounded px-2 py-1 text-xs text-gray-700 hover:bg-gray-100">Riapri</button>
                    : <button type="button" onClick={() => cambiaStato(voce, 'chiusa')} aria-label={`Chiudi ${voce.titolo}`} className="rounded px-2 py-1 text-xs text-gray-700 hover:bg-gray-100">Chiudi</button>}
                  {editMode && <button type="button" onClick={() => elimina(voce)} aria-label={`Elimina ${voce.titolo}`} className="rounded p-1.5 text-red-600 hover:bg-red-50"><Trash2 size={15} /></button>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {editor && <SteeringIssueEditor issue={editor.issue} pillarId={filtri.pillar && filtri.pillar !== '__trasversali' ? filtri.pillar : ''} pillars={data.pillars} onClose={() => setEditor(null)} onSave={salva} />}
    </div>
  )
}
