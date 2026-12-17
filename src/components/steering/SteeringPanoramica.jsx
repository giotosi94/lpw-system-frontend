import { useCallback, useEffect, useState } from 'react'
import api from '../../services/api'
import { errorText } from '../masterplan/MasterplanUi'
import SteeringDettaglio from './SteeringDettaglio'
import { PillarTag, Semaforo } from './SteeringUi'
import { descriviKpi, descriviLoss, percentuale } from './steeringUtils'

function CellaSemaforo({ dati, descrizione }) {
  return (
    <div className="flex items-start gap-2.5">
      <span className="mt-0.5"><Semaforo colore={dati.colore} titolo={dati.forzato ? `Forzato (calcolato: ${dati.colore_calcolato})` : undefined} /></span>
      <div className="min-w-0">
        <div className="text-sm">{descrizione}</div>
        {dati.forzato && <span className="mr-1 inline-block rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-amber-800">forzato</span>}
        {dati.commento && <div className="mt-0.5 text-xs text-gray-600 break-words" style={{ display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }} title={dati.commento}>{dati.commento}</div>}
      </div>
    </div>
  )
}

function CellaIssue({ aperte, decisioni, scadute }) {
  if (!aperte) return <span className="text-gray-400">—</span>
  return (
    <div className="flex flex-wrap items-center gap-1.5 text-sm">
      <span className="font-semibold">{aperte}</span>
      <span className="text-xs text-gray-500">{aperte === 1 ? 'aperta' : 'aperte'}</span>
      {decisioni > 0 && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800">{decisioni} da decidere</span>}
      {scadute > 0 && <span className="rounded-full bg-red-100 px-2 py-0.5 text-xs font-semibold text-red-700">{scadute} {scadute === 1 ? 'scaduta' : 'scadute'}</span>}
    </div>
  )
}

export default function SteeringPanoramica({ pilastroId, onApri, onIndietro, onVaiHotIssues }) {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const res = await api.get('/steering/panoramica')
      setData(res.data)
    } catch (err) {
      setError(errorText(err, 'Impossibile caricare la panoramica.'))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load, pilastroId])

  if (loading && !data) return <div className="lpw-card p-12 text-center text-gray-400">Caricamento panoramica...</div>
  if (error && !data) {
    return (
      <div role="alert" className="lpw-card p-8 text-center space-y-3">
        <p className="text-sm text-red-700">{error}</p>
        <button type="button" onClick={load} className="px-4 py-2 border rounded-lg text-sm hover:bg-gray-50">Riprova</button>
      </div>
    )
  }

  const pillars = data.righe.map(riga => riga.pillar)
  if (pilastroId) {
    const trovato = pillars.find(pilastro => pilastro._id === pilastroId)
    if (!trovato) {
      return (
        <div className="lpw-card p-8 text-center space-y-3">
          <p className="text-sm text-gray-600">Questo pilastro non è più disponibile.</p>
          <button type="button" onClick={onIndietro} className="px-4 py-2 border rounded-lg text-sm hover:bg-gray-50">Torna alla panoramica</button>
        </div>
      )
    }
    return <SteeringDettaglio pilastro={trovato} pillars={pillars} soglie={data.soglie} onIndietro={onIndietro} onChanged={load} />
  }

  const soglie = data.soglie
  const trasversali = data.trasversali
  return (
    <div className="space-y-3">
      <p className="text-xs text-gray-600">
        Semafori calcolati dai dati del sistema: <strong>KPI/KAI</strong> verde se almeno il {percentuale(soglie.verde)} degli indicatori con target YTD è in target, giallo dal {percentuale(soglie.giallo)}, rosso sotto.
        {' '}<strong>Loss Reduction</strong> verde se nessun progetto aperto è in ritardo, giallo fino al {percentuale(soglie.ritardo_giallo)} dei progetti in ritardo, rosso oltre. Il colore si può forzare con un commento dal dettaglio del pilastro.
      </p>
      <div className="lpw-card relative overflow-x-auto">
        <table className="w-full text-sm" style={{ tableLayout: 'fixed', minWidth: 860 }}>
          <caption className="sr-only">Panoramica dei pilastri per lo steering committee</caption>
          <colgroup>
            <col style={{ width: 130 }} /><col style={{ width: '30%' }} /><col style={{ width: '30%' }} /><col style={{ width: '24%' }} /><col style={{ width: 90 }} />
          </colgroup>
          <thead className="bg-background/70">
            <tr className="text-left text-gray-500 border-b border-warm-border">
              <th className="px-3 py-4 font-semibold">Pilastro</th>
              <th className="px-3 py-4 font-semibold">KPI/KAI Trend</th>
              <th className="px-3 py-4 font-semibold">Loss Reduction Projects</th>
              <th className="px-3 py-4 font-semibold">Hot issues</th>
              <th className="px-3 py-4"><span className="sr-only">Azioni</span></th>
            </tr>
          </thead>
          <tbody>
            {data.righe.length === 0 && <tr><td colSpan={5} className="px-3 py-10 text-center text-gray-500">Nessun pilastro attivo.</td></tr>}
            {data.righe.map(riga => (
              <tr key={riga.pillar._id} onClick={() => onApri(riga.pillar._id)} className="cursor-pointer border-t border-warm-border align-top hover:bg-background/60">
                <td className="px-3 py-3"><PillarTag sigla={riga.pillar.sigla} color={riga.pillar.color} label={riga.pillar.label} /></td>
                <td className="px-3 py-3"><CellaSemaforo dati={riga.kpi} descrizione={descriviKpi(riga.kpi)} /></td>
                <td className="px-3 py-3"><CellaSemaforo dati={riga.loss} descrizione={descriviLoss(riga.loss)} /></td>
                <td className="px-3 py-3"><CellaIssue aperte={riga.issue_aperte} decisioni={riga.issue_decisioni} scadute={riga.issue_scadute} /></td>
                <td className="px-3 py-3 text-right">
                  <button type="button" onClick={event => { event.stopPropagation(); onApri(riga.pillar._id) }} aria-label={`Apri il dettaglio di ${riga.pillar.sigla}`} className="rounded-lg border border-warm-border bg-white px-3 py-1 text-xs text-gray-700 hover:bg-gray-50">Apri</button>
                </td>
              </tr>
            ))}
            <tr onClick={() => onVaiHotIssues('__trasversali')} className="cursor-pointer border-t border-warm-border bg-background/30 align-top hover:bg-background/60">
              <td className="px-3 py-3 text-xs font-semibold text-gray-600">Trasversali</td>
              <td className="px-3 py-3 text-xs text-gray-500" colSpan={2}>Hot issues che non riguardano un solo pilastro</td>
              <td className="px-3 py-3"><CellaIssue aperte={trasversali.aperte} decisioni={trasversali.decisioni} scadute={trasversali.scadute} /></td>
              <td className="px-3 py-3 text-right">
                <button type="button" onClick={event => { event.stopPropagation(); onVaiHotIssues('__trasversali') }} aria-label="Apri le hot issues trasversali" className="rounded-lg border border-warm-border bg-white px-3 py-1 text-xs text-gray-700 hover:bg-gray-50">Apri</button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  )
}
