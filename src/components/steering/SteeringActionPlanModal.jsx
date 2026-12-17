import { useState } from 'react'
import api from '../../services/api'
import UserPicker from '../UserPicker'
import { Field, Modal, errorText, inputClass } from '../masterplan/MasterplanUi'
import { formActionPlan, payloadActionPlan, statiNuoviActionPlan, validaActionPlan } from './riunioniUtils'

export default function SteeringActionPlanModal({ riunione, azione, pillars, stati, onClose, onCreato }) {
  const [form, setForm] = useState(() => formActionPlan(azione, riunione, stati))
  const [errore, setErrore] = useState('')
  const [occupato, setOccupato] = useState(false)
  const [creato, setCreato] = useState(null)
  const set = patch => { setForm(corrente => ({ ...corrente, ...patch })); setErrore('') }

  async function conferma(event) {
    event.preventDefault()
    if (occupato) return
    const problema = creato ? '' : validaActionPlan(form)
    if (problema) {
      setErrore(problema)
      return
    }
    setOccupato(true)
    setErrore('')
    let plan = creato
    if (!plan) {
      try {
        const res = await api.post('/action-plans/', payloadActionPlan(form))
        plan = { id: res.data._id, numero: res.data.numero }
        setCreato(plan)
      } catch (err) {
        setErrore(errorText(err, 'Action Plan non creato. Riprova.'))
        setOccupato(false)
        return
      }
    }
    try {
      await api.post(`/steering/riunioni/${riunione._id}/azioni/${azione._id}/action-plan`, { action_plan_id: plan.id })
      onCreato(plan.numero)
    } catch (err) {
      setErrore(`${plan.numero} è stato creato ma non è collegato alla riunione: ${errorText(err, 'collegamento non riuscito')}. Premi “Collega ${plan.numero}” per riprovare, senza crearne un altro.`)
      setOccupato(false)
    }
  }

  return (
    <Modal title="Valida Action Plan" subtitle={riunione.titolo} onClose={onClose} wide>
      <form onSubmit={conferma} className="space-y-4">
        <Field label="Titolo *">
          <input autoFocus value={form.titolo} onChange={event => set({ titolo: event.target.value })} disabled={Boolean(creato)} maxLength={300} className={`${inputClass} disabled:bg-gray-100`} />
        </Field>
        <div>
          <span className="mb-1 block text-xs font-medium text-gray-600">Responsabile{azione.owner_testo ? ` (nel testo: ${azione.owner_testo})` : ''}</span>
          <UserPicker value={form.responsabile} onChange={valore => set({ responsabile: valore })} mode="single" minSearchChars={1} showRoleBadge={false} disabled={Boolean(creato)} placeholder="Cerca per nome o email…" />
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Field label="Scadenza"><input type="date" value={form.scadenza} onChange={event => set({ scadenza: event.target.value })} disabled={Boolean(creato)} className={`${inputClass} disabled:bg-gray-100`} /></Field>
          <Field label="Pillar">
            <select value={form.pillar_id} onChange={event => set({ pillar_id: event.target.value })} disabled={Boolean(creato)} className={`${inputClass} disabled:bg-gray-100`}>
              <option value="">Nessuno</option>
              {pillars.map(pilastro => <option key={pilastro._id} value={pilastro._id}>{pilastro.sigla}</option>)}
            </select>
          </Field>
          <Field label="Stato">
            <select value={form.stato} onChange={event => set({ stato: event.target.value })} disabled={Boolean(creato)} className={`${inputClass} disabled:bg-gray-100`}>
              {statiNuoviActionPlan(stati).map(nome => <option key={nome} value={nome}>{nome}</option>)}
            </select>
          </Field>
        </div>
        <Field label="Descrizione">
          <textarea value={form.descrizione} onChange={event => set({ descrizione: event.target.value })} disabled={Boolean(creato)} rows={2} className={`${inputClass} disabled:bg-gray-100`} />
        </Field>
        {errore && <p role="alert" className="text-sm text-red-700">{errore}</p>}
        <div className="flex justify-end gap-2 border-t pt-4">
          <button type="button" onClick={onClose} disabled={occupato} className="rounded-lg border px-4 py-2 text-sm disabled:opacity-50">Annulla</button>
          <button type="submit" disabled={occupato} className="rounded-lg bg-primary px-5 py-2 text-sm text-white hover:bg-primary-light disabled:opacity-50">
            {occupato ? 'Creo...' : creato ? `Collega ${creato.numero}` : 'Crea Action Plan'}
          </button>
        </div>
      </form>
    </Modal>
  )
}
