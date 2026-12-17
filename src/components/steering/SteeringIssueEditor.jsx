import { useEffect, useRef, useState } from 'react'
import { Link2, X } from 'lucide-react'
import api from '../../services/api'
import UserPicker from '../UserPicker'
import { Field, Modal, Toggle, errorText, inputClass } from '../masterplan/MasterplanUi'
import { STATI_ISSUE, emptyIssue, formToPayload, issueToForm } from './steeringUtils'

const ETICHETTA_TIPO = { kaizen: 'Kaizen', action_plan: 'Action Plan' }

export default function SteeringIssueEditor({ issue, iniziale, sottotitolo, pillarId, pillars, onClose, onSave }) {
  const [form, setForm] = useState(() => (issue ? issueToForm(issue) : { ...emptyIssue(pillarId), ...(iniziale || {}) }))
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [tipoRicerca, setTipoRicerca] = useState(null)
  const [ricerca, setRicerca] = useState('')
  const [risultati, setRisultati] = useState([])
  const [caricamento, setCaricamento] = useState(false)
  const [erroreRicerca, setErroreRicerca] = useState('')
  const contatore = useRef(0)
  const collegamento = form.collegamento
  const statoBloccato = Boolean(collegamento && collegamento.chiuso)
  const set = patch => setForm(corrente => ({ ...corrente, ...patch }))

  useEffect(() => { setError('') }, [form])

  useEffect(() => {
    if (!tipoRicerca) return undefined
    const numero = contatore.current + 1
    contatore.current = numero
    setCaricamento(true)
    setErroreRicerca('')
    const timer = setTimeout(async () => {
      try {
        const res = await api.get(`/masterplan/collegabili?tipo=${tipoRicerca}&q=${encodeURIComponent(ricerca.trim())}`)
        if (contatore.current === numero) setRisultati(res.data || [])
      } catch (err) {
        if (contatore.current === numero) {
          setRisultati([])
          setErroreRicerca(errorText(err, 'Ricerca non riuscita.'))
        }
      } finally {
        if (contatore.current === numero) setCaricamento(false)
      }
    }, ricerca ? 250 : 0)
    return () => clearTimeout(timer)
  }, [tipoRicerca, ricerca])

  function scegliTipo(tipo) {
    setTipoRicerca(corrente => (corrente === tipo ? null : tipo))
    setRicerca('')
    setRisultati([])
  }

  function collega(elemento) {
    setForm(corrente => ({
      ...corrente,
      collegamento: { tipo: elemento.tipo, id: elemento.id, numero: elemento.numero, titolo: elemento.titolo, stato: elemento.stato, chiuso: elemento.chiuso, trovato: true },
      titolo: corrente.titolo.trim() ? corrente.titolo : elemento.titolo,
      pillar_id: corrente.pillar_id || (pillars.some(pilastro => pilastro._id === elemento.pillar_id) ? elemento.pillar_id : ''),
      owner: corrente.owner || elemento.leader || null,
    }))
    setTipoRicerca(null)
    setRicerca('')
    setRisultati([])
  }

  async function submit(event) {
    event.preventDefault()
    if (saving) return
    const risultato = formToPayload(form)
    if (risultato.error) {
      setError(risultato.error)
      return
    }
    setSaving(true)
    setError('')
    try {
      await onSave(risultato.payload)
    } catch (err) {
      setError(err.message)
      setSaving(false)
    }
  }

  return (
    <Modal title={issue ? 'Modifica hot issue' : 'Nuova hot issue'} subtitle={issue ? issue.titolo : sottotitolo || 'Steering committee'} onClose={onClose} wide>
      <form onSubmit={submit} className="space-y-4">
        <Field label="Titolo *">
          <input autoFocus value={form.titolo} onChange={event => set({ titolo: event.target.value })} maxLength={200} className={inputClass} />
        </Field>
        <Field label="Descrizione">
          <textarea value={form.descrizione} onChange={event => set({ descrizione: event.target.value })} rows={3} maxLength={3000} className={inputClass} />
        </Field>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Field label="Pillar">
            <select value={form.pillar_id} onChange={event => set({ pillar_id: event.target.value })} className={inputClass}>
              <option value="">Trasversale (nessun pillar)</option>
              {pillars.map(pilastro => <option key={pilastro._id} value={pilastro._id}>{pilastro.sigla} · {pilastro.label}</option>)}
            </select>
          </Field>
          <Field label="Scadenza">
            <input type="date" value={form.scadenza} onChange={event => set({ scadenza: event.target.value })} className={inputClass} />
          </Field>
          <Field label="Stato" hint={statoBloccato ? 'Il progetto collegato è chiuso: la hot issue risulta chiusa.' : undefined}>
            <select value={form.stato} onChange={event => set({ stato: event.target.value })} disabled={statoBloccato} className={`${inputClass} disabled:bg-gray-100`}>
              {STATI_ISSUE.map(stato => <option key={stato.id} value={stato.id}>{stato.label}</option>)}
            </select>
          </Field>
        </div>

        <div>
          <span className="block text-xs font-medium text-gray-600 mb-1">Tipo</span>
          <div className="flex flex-wrap gap-2">
            <Toggle active={form.tipo === 'decisione'} onClick={() => set({ tipo: 'decisione' })}>Da decidere</Toggle>
            <Toggle active={form.tipo === 'informativa'} onClick={() => set({ tipo: 'informativa' })}>Informativa</Toggle>
          </div>
          <p className="mt-1 text-xs text-gray-500">“Da decidere” entra nell’ordine del giorno dello steering; “Informativa” è solo da tenere presente.</p>
        </div>

        <div>
          <span className="block text-xs font-medium text-gray-600 mb-1">Owner</span>
          <UserPicker value={form.owner} onChange={selezionato => set({ owner: selezionato })} mode="single" minSearchChars={1} showRoleBadge={false} placeholder="Cerca per nome o email…" />
        </div>

        <div className="rounded-lg border border-warm-border bg-background/40 p-3 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-gray-600">Collega a un progetto del sistema (facoltativo)</span>
            <Toggle active={tipoRicerca === 'kaizen'} onClick={() => scegliTipo('kaizen')}>Kaizen</Toggle>
            <Toggle active={tipoRicerca === 'action_plan'} onClick={() => scegliTipo('action_plan')}>Action Plan</Toggle>
          </div>
          {collegamento && (
            <div className={`flex flex-wrap items-center gap-2 rounded-lg border px-3 py-2 text-sm ${collegamento.trovato === false ? 'border-red-300 bg-red-50' : 'border-warm-border bg-white'}`}>
              <Link2 size={15} aria-hidden="true" />
              <span className="font-semibold">{ETICHETTA_TIPO[collegamento.tipo]}</span>
              <span className="font-mono">{collegamento.numero}</span>
              <span className="min-w-0 flex-1 truncate">{collegamento.titolo}</span>
              {collegamento.trovato === false ? <span className="text-xs text-red-700">Il progetto collegato non esiste più</span> : collegamento.stato && <span className="text-xs text-gray-600">{collegamento.stato}</span>}
              <button type="button" onClick={() => set({ collegamento: null })} className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs text-gray-600 hover:bg-gray-100" aria-label="Scollega progetto">
                <X size={13} /> Scollega
              </button>
            </div>
          )}
          {tipoRicerca && (
            <div className="space-y-2">
              <input autoFocus value={ricerca} onChange={event => setRicerca(event.target.value)} maxLength={80} placeholder={`Cerca ${ETICHETTA_TIPO[tipoRicerca]} per numero o titolo...`} aria-label="Cerca progetto da collegare" className={inputClass} />
              <ul className="max-h-48 overflow-y-auto rounded-lg border border-warm-border bg-white" aria-label="Risultati della ricerca">
                {caricamento && <li className="px-3 py-2 text-sm text-gray-500">Ricerca...</li>}
                {!caricamento && erroreRicerca && <li role="alert" className="px-3 py-2 text-sm text-red-700">{erroreRicerca}</li>}
                {!caricamento && !erroreRicerca && risultati.length === 0 && <li className="px-3 py-2 text-sm text-gray-500">Nessun risultato.</li>}
                {!caricamento && risultati.map(elemento => (
                  <li key={elemento.id} className="border-b last:border-b-0">
                    <button type="button" onClick={() => collega(elemento)} className="flex w-full items-center gap-3 px-3 py-2 text-left text-sm hover:bg-blue-50">
                      <span className="font-mono shrink-0">{elemento.numero}</span>
                      <span className="min-w-0 flex-1 truncate">{elemento.titolo}</span>
                      {elemento.pillar_sigla && <span className="shrink-0 text-xs font-semibold text-gray-600">{elemento.pillar_sigla}</span>}
                      <span className="shrink-0 text-xs text-gray-500">{elemento.stato}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <p className="text-xs text-gray-500">Se il progetto collegato viene chiuso, anche la hot issue risulta chiusa.</p>
        </div>

        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}

        <div className="flex justify-end gap-2 border-t pt-4">
          <button type="button" onClick={onClose} disabled={saving} className="px-4 py-2 border rounded-lg text-sm disabled:opacity-50">Annulla</button>
          <button type="submit" disabled={saving} className="px-5 py-2 bg-primary text-white rounded-lg text-sm hover:bg-primary-light disabled:opacity-50">{saving ? 'Salvo...' : 'Salva'}</button>
        </div>
      </form>
    </Modal>
  )
}
