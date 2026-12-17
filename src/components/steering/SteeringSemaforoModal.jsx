import { useState } from 'react'
import { Field, Modal, Toggle, inputClass } from '../masterplan/MasterplanUi'
import { AREE, descriviKpi, descriviLoss, infoSemaforo } from './steeringUtils'
import { Semaforo } from './SteeringUi'

export default function SteeringSemaforoModal({ area, pilastro, dati, onClose, onSave }) {
  const [colore, setColore] = useState(dati.forzato ? dati.colore : '')
  const [commento, setCommento] = useState(dati.commento || '')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const descrizione = area === 'kpi' ? descriviKpi(dati) : descriviLoss(dati)
  const calcolato = infoSemaforo(dati.colore_calcolato)

  async function submit(event) {
    event.preventDefault()
    if (saving) return
    setSaving(true)
    setError('')
    try {
      await onSave({ area, semaforo: { colore: colore || null, commento: commento.trim() } })
    } catch (err) {
      setError(err.message)
      setSaving(false)
    }
  }

  return (
    <Modal title={`${AREE[area].titolo} · ${pilastro.sigla}`} subtitle="Semaforo e commento visibili a tutti" onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <p className="flex items-center gap-2 rounded-lg border border-warm-border bg-background/40 px-3 py-2 text-sm">
          <Semaforo colore={dati.colore_calcolato} />
          <span>Calcolato dal sistema: <strong>{calcolato.label.toLowerCase()}</strong> ({descrizione})</span>
        </p>
        <div>
          <span className="block text-xs font-medium text-gray-600 mb-1">Semaforo</span>
          <div className="flex flex-wrap gap-2">
            <Toggle active={colore === ''} onClick={() => setColore('')}>Automatico</Toggle>
            {['verde', 'giallo', 'rosso'].map(valore => (
              <Toggle key={valore} active={colore === valore} onClick={() => setColore(valore)}>
                <span className="inline-flex items-center gap-1.5"><Semaforo colore={valore} size={12} />{infoSemaforo(valore).label}</span>
              </Toggle>
            ))}
          </div>
          <p className="mt-1 text-xs text-gray-500">Scegli un colore solo se il giudizio è diverso da quello calcolato, e spiegalo nel commento.</p>
        </div>
        <Field label="Commento">
          <textarea value={commento} onChange={event => setCommento(event.target.value)} rows={4} maxLength={1000} placeholder="Per esempio: OEE in peggioramento vs 24; Waste KO ma stazionario vs fine 2024" className={inputClass} />
        </Field>
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        <div className="flex justify-end gap-2 border-t pt-4">
          <button type="button" onClick={onClose} disabled={saving} className="px-4 py-2 border rounded-lg text-sm disabled:opacity-50">Annulla</button>
          <button type="submit" disabled={saving} className="px-5 py-2 bg-primary text-white rounded-lg text-sm hover:bg-primary-light disabled:opacity-50">{saving ? 'Salvo...' : 'Salva'}</button>
        </div>
      </form>
    </Modal>
  )
}
