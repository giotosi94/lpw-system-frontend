import { useState } from 'react'
import { Field, Modal, inputClass } from '../masterplan/MasterplanUi'
import { validaVoce } from './riunioniUtils'

const TITOLI = { decisione: 'Aggiungi come decisione', azione: 'Aggiungi come azione' }

export default function SteeringPuntoModal({ tipo, sezione, punto, pillars, onClose, onConferma }) {
  const [testo, setTesto] = useState(punto.testo.slice(0, 1000))
  const [pillarId, setPillarId] = useState(sezione.pillar_id || '')
  const [errore, setErrore] = useState('')
  const [occupato, setOccupato] = useState(false)

  async function conferma(event) {
    event.preventDefault()
    if (occupato) return
    const problema = validaVoce(testo)
    if (problema) {
      setErrore(problema)
      return
    }
    setOccupato(true)
    setErrore('')
    try {
      await onConferma({ testo: testo.trim(), pillar_id: pillarId || null })
    } catch (err) {
      setErrore(err.message)
      setOccupato(false)
    }
  }

  return (
    <Modal title={TITOLI[tipo]} subtitle={`Dall'argomento: ${sezione.titolo}`} onClose={onClose} wide>
      <form onSubmit={conferma} className="space-y-4">
        <Field label="Testo *">
          <textarea autoFocus value={testo} onChange={event => { setTesto(event.target.value); setErrore('') }} rows={4} maxLength={1000} className={inputClass} />
        </Field>
        <Field label="Pilastro">
          <select value={pillarId} onChange={event => setPillarId(event.target.value)} className={inputClass}>
            <option value="">Senza pilastro</option>
            {pillars.map(pilastro => <option key={pilastro._id} value={pilastro._id}>{pilastro.sigla} · {pilastro.label}</option>)}
          </select>
        </Field>
        {errore && <p role="alert" className="text-sm text-red-700">{errore}</p>}
        <div className="flex justify-end gap-2 border-t pt-4">
          <button type="button" onClick={onClose} disabled={occupato} className="rounded-lg border px-4 py-2 text-sm disabled:opacity-50">Annulla</button>
          <button type="submit" disabled={occupato} className="rounded-lg bg-primary px-5 py-2 text-sm text-white hover:bg-primary-light disabled:opacity-50">{occupato ? 'Salvo...' : 'Aggiungi'}</button>
        </div>
      </form>
    </Modal>
  )
}
