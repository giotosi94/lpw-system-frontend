import { useCallback, useEffect, useState } from 'react'
import { Plus } from 'lucide-react'
import api from '../../services/api'
import UserPicker from '../UserPicker'
import { Field, Modal, errorText, inputClass } from '../masterplan/MasterplanUi'
import SteeringRiunioneDettaglio from './SteeringRiunioneDettaglio'
import { formatData } from './steeringUtils'
import { datiToPayload, infoStatoRiunione, oggiIso, titoloPredefinito, validaDati } from './riunioniUtils'

function NuovaRiunione({ onClose, onCreata }) {
  const [dati, setDati] = useState(() => ({ titolo: titoloPredefinito(), data: oggiIso(), presenti: [], note: '' }))
  const [errore, setErrore] = useState('')
  const [occupato, setOccupato] = useState(false)

  async function crea(event) {
    event.preventDefault()
    if (occupato) return
    const problema = validaDati(dati)
    if (problema) { setErrore(problema); return }
    setOccupato(true)
    setErrore('')
    try {
      const res = await api.post('/steering/riunioni', datiToPayload(dati))
      onCreata(res.data._id)
    } catch (err) {
      setErrore(errorText(err, 'Creazione non riuscita. Riprova.'))
      setOccupato(false)
    }
  }

  return (
    <Modal title="Nuova riunione" subtitle="Steering committee" onClose={onClose}>
      <form onSubmit={crea} className="space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_180px]">
          <Field label="Titolo *"><input autoFocus value={dati.titolo} onChange={event => { setDati({ ...dati, titolo: event.target.value }); setErrore('') }} maxLength={150} className={inputClass} /></Field>
          <Field label="Data *"><input type="date" value={dati.data} onChange={event => { setDati({ ...dati, data: event.target.value }); setErrore('') }} className={inputClass} /></Field>
        </div>
        <div>
          <span className="mb-1 block text-xs font-medium text-gray-600">Presenti</span>
          <UserPicker value={dati.presenti} onChange={valore => setDati({ ...dati, presenti: Array.isArray(valore) ? valore : [] })} mode="multi" minSearchChars={1} showRoleBadge={false} placeholder="Cerca per nome o email…" />
        </div>
        {errore && <p role="alert" className="text-sm text-red-700">{errore}</p>}
        <div className="flex justify-end gap-2 border-t pt-4">
          <button type="button" onClick={onClose} disabled={occupato} className="rounded-lg border px-4 py-2 text-sm disabled:opacity-50">Annulla</button>
          <button type="submit" disabled={occupato} className="rounded-lg bg-primary px-5 py-2 text-sm text-white hover:bg-primary-light disabled:opacity-50">{occupato ? 'Creo...' : 'Crea riunione'}</button>
        </div>
      </form>
    </Modal>
  )
}

export default function SteeringRiunioni({ riunioneId, onApri, onIndietro, onVaiHotIssues }) {
  const [riunioni, setRiunioni] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [nuova, setNuova] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const res = await api.get('/steering/riunioni')
      setRiunioni(res.data.riunioni)
    } catch (err) {
      setError(errorText(err, 'Impossibile caricare le riunioni.'))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { if (!riunioneId) load() }, [load, riunioneId])

  if (riunioneId) return <SteeringRiunioneDettaglio key={riunioneId} riunioneId={riunioneId} onIndietro={onIndietro} onVaiHotIssues={onVaiHotIssues} />
  if (loading && !riunioni) return <div className="lpw-card p-12 text-center text-gray-400">Caricamento riunioni...</div>
  if (error && !riunioni) {
    return (
      <div role="alert" className="lpw-card p-8 text-center space-y-3">
        <p className="text-sm text-red-700">{error}</p>
        <button type="button" onClick={load} className="rounded-lg border px-4 py-2 text-sm hover:bg-gray-50">Riprova</button>
      </div>
    )
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-gray-600">Ogni riunione conserva decisioni, azioni, hot issues create e lo scatto dei semafori alla chiusura.</p>
        <button type="button" onClick={() => setNuova(true)} className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-sm text-white hover:bg-primary-light"><Plus size={15} /> Nuova riunione</button>
      </div>
      <div className="lpw-card relative overflow-x-auto">
        <table className="w-full text-sm" style={{ tableLayout: 'fixed', minWidth: 760 }}>
          <caption className="sr-only">Elenco delle riunioni dello steering committee</caption>
          <colgroup><col style={{ width: 110 }} /><col /><col style={{ width: 100 }} /><col style={{ width: 90 }} /><col style={{ width: 100 }} /><col style={{ width: 120 }} /><col style={{ width: 110 }} /><col style={{ width: 80 }} /></colgroup>
          <thead className="bg-background/70">
            <tr className="text-left text-gray-500 border-b border-warm-border">
              <th className="px-3 py-4 font-semibold">Data</th><th className="px-3 py-4 font-semibold">Riunione</th><th className="px-3 py-4 font-semibold">Stato</th><th className="px-3 py-4 font-semibold">Presenti</th><th className="px-3 py-4 font-semibold">Decisioni</th><th className="px-3 py-4 font-semibold">Azioni (fatte)</th><th className="px-3 py-4 font-semibold">Hot issues</th><th className="px-3 py-4"><span className="sr-only">Azioni</span></th>
            </tr>
          </thead>
          <tbody>
            {riunioni.length === 0 && <tr><td colSpan={8} className="px-3 py-10 text-center text-gray-500">Nessuna riunione. Premi “Nuova riunione” per cominciare.</td></tr>}
            {riunioni.map(riunione => {
              const stato = infoStatoRiunione(riunione.stato)
              return (
                <tr key={riunione._id} onClick={() => onApri(riunione._id)} className="cursor-pointer border-t border-warm-border hover:bg-background/60">
                  <td className="px-3 py-3 whitespace-nowrap">{formatData(riunione.data)}</td>
                  <td className="px-3 py-3 font-medium break-words">{riunione.titolo}</td>
                  <td className="px-3 py-3"><span className="rounded-full px-2 py-0.5 text-xs font-semibold" style={{ color: stato.color, backgroundColor: stato.background }}>{stato.label}</span></td>
                  <td className="px-3 py-3">{riunione.presenti}</td>
                  <td className="px-3 py-3">{riunione.decisioni}</td>
                  <td className="px-3 py-3">{riunione.azioni ? `${riunione.azioni} (${riunione.azioni_fatte})` : '—'}</td>
                  <td className="px-3 py-3">{riunione.hot_issues || '—'}</td>
                  <td className="px-3 py-3 text-right"><button type="button" onClick={event => { event.stopPropagation(); onApri(riunione._id) }} aria-label={`Apri la riunione ${riunione.titolo}`} className="rounded-lg border border-warm-border bg-white px-3 py-1 text-xs text-gray-700 hover:bg-gray-50">Apri</button></td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      {nuova && <NuovaRiunione onClose={() => setNuova(false)} onCreata={id => { setNuova(false); onApri(id) }} />}
    </div>
  )
}
