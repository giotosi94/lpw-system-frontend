import { useState } from 'react'
import api from '../../services/api'
import { errorText, inputClass } from '../masterplan/MasterplanUi'
import { riepilogoImportazione } from './riunioniUtils'

export default function SteeringCopilotImport({ riunioneId, onImportato }) {
  const [testo, setTesto] = useState('')
  const [errore, setErrore] = useState('')
  const [esito, setEsito] = useState('')
  const [occupato, setOccupato] = useState(false)

  async function importa() {
    if (!testo.trim() || occupato) return
    setOccupato(true)
    setErrore('')
    setEsito('')
    try {
      const res = await api.post(`/steering/riunioni/${riunioneId}/importa`, { testo })
      setEsito(riepilogoImportazione(res.data))
      setTesto('')
      onImportato(res.data.riunione)
    } catch (err) {
      setErrore(errorText(err, 'Importazione non riuscita. Riprova.'))
    } finally {
      setOccupato(false)
    }
  }

  return (
    <section className="lpw-card p-4 space-y-3" aria-label="Importa le note di Teams">
      <h3 className="lpw-section-title">Importa le note di Teams</h3>
      <textarea aria-label="Note di Teams" value={testo} onChange={event => { setTesto(event.target.value); setErrore('') }} rows={6} maxLength={60000} placeholder="Incolla qui le note della riunione" className={`${inputClass} font-mono text-xs`} />
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={importa} disabled={!testo.trim() || occupato} className="rounded-lg bg-primary px-4 py-2 text-sm text-white hover:bg-primary-light disabled:opacity-50">{occupato ? 'Importo...' : 'Importa'}</button>
        {esito && <span role="status" className="text-sm text-green-700">{esito}</span>}
      </div>
      {errore && <p role="alert" className="text-sm text-red-700">{errore}</p>}
    </section>
  )
}
