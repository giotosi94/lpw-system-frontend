import { useCallback, useEffect, useState } from 'react'
import { Plus } from 'lucide-react'
import api from '../../services/api'
import { PersonChip, errorText } from '../masterplan/MasterplanUi'
import SteeringIssueEditor from './SteeringIssueEditor'
import SteeringSemaforoModal from './SteeringSemaforoModal'
import { PillarTag, Semaforo, TipoBadge } from './SteeringUi'
import { descriviKpi, descriviLoss, formatData, formatDataOra, formatNumero, infoSemaforo, issueToPayload, percentuale } from './steeringUtils'

function Riquadro({ titolo, dati, descrizione, onModifica, figli, vuoto }) {
  const info = infoSemaforo(dati.colore)
  return (
    <section className="lpw-card overflow-hidden" aria-label={titolo}>
      <h3 className="bg-slate-600 px-4 py-2 text-center text-base font-bold text-white">{titolo}</h3>
      <div className="flex gap-4 p-4">
        <div className="flex w-16 shrink-0 flex-col items-center gap-1 rounded-lg border border-warm-border bg-background/40 py-3">
          <Semaforo colore={dati.colore} size={34} />
          <span className="text-[11px] font-semibold uppercase text-gray-600">{info.label}</span>
        </div>
        <div className="min-w-0 flex-1 space-y-2">
          <p className="text-sm font-medium">{descrizione}{dati.forzato && <span className="ml-2 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-amber-800">forzato (calcolato: {infoSemaforo(dati.colore_calcolato).label.toLowerCase()})</span>}</p>
          {dati.commento && (
            <blockquote className="border-l-2 border-gray-300 pl-3 text-sm text-gray-700 whitespace-pre-line break-words">
              {dati.commento}
              {dati.commento_da && <footer className="mt-1 text-xs text-gray-500">{dati.commento_da}{dati.commento_il ? ` · ${formatDataOra(dati.commento_il)}` : ''}</footer>}
            </blockquote>
          )}
          {figli.length > 0 ? <ul className="space-y-1.5 text-sm">{figli}</ul> : <p className="text-xs text-gray-500">{vuoto}</p>}
          <button type="button" onClick={onModifica} className="rounded-lg border border-warm-border bg-white px-3 py-1.5 text-xs text-gray-700 hover:bg-gray-50">Modifica semaforo e commento</button>
        </div>
      </div>
    </section>
  )
}

export default function SteeringDettaglio({ pilastro, pillars, soglie, onIndietro, onChanged }) {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [editor, setEditor] = useState(null)
  const [semaforo, setSemaforo] = useState(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const res = await api.get(`/steering/pilastri/${pilastro._id}`)
      setData(res.data)
    } catch (err) {
      setError(errorText(err, 'Impossibile caricare il dettaglio del pilastro.'))
    } finally {
      setLoading(false)
    }
  }, [pilastro._id])

  useEffect(() => { load() }, [load])

  async function salvaSemaforo(payload) {
    try {
      await api.put(`/steering/pilastri/${pilastro._id}/semaforo`, payload)
    } catch (err) {
      throw new Error(errorText(err, 'Salvataggio non riuscito. Riprova.'))
    }
    setSemaforo(null)
    await load()
    onChanged()
  }

  async function salvaIssue(payload) {
    try {
      if (editor.issue) await api.put(`/steering/hot-issues/${editor.issue._id}`, payload)
      else await api.post('/steering/hot-issues', payload)
    } catch (err) {
      throw new Error(errorText(err, 'Salvataggio non riuscito. Riprova.'))
    }
    setEditor(null)
    setMessage('')
    await load()
    onChanged()
  }

  async function chiudi(issue) {
    try {
      await api.put(`/steering/hot-issues/${issue._id}`, issueToPayload(issue, 'chiusa'))
      setMessage('')
      await load()
      onChanged()
    } catch (err) {
      setMessage(errorText(err, 'Operazione non riuscita.'))
    }
  }

  if (loading && !data) return <div className="lpw-card p-12 text-center text-gray-400">Caricamento dettaglio...</div>
  if (error && !data) {
    return (
      <div role="alert" className="lpw-card p-8 text-center space-y-3">
        <p className="text-sm text-red-700">{error}</p>
        <button type="button" onClick={load} className="px-4 py-2 border rounded-lg text-sm hover:bg-gray-50">Riprova</button>
      </div>
    )
  }

  const fuori = data.kpi.elenco_fuori.map(riga => (
    <li key={riga._id} className="flex flex-wrap items-baseline justify-between gap-x-3">
      <span className="font-medium">{riga.tipo === 'KAI' ? 'KAI · ' : ''}{riga.nome}</span>
      <span className="text-xs text-gray-600">YTD {formatNumero(riga.ytd, riga.decimali, riga.unita)} · target {formatNumero(riga.target_ytd, riga.decimali, riga.unita)} {riga.direzione === 'giu' ? '↓' : '↑'}</span>
    </li>
  ))
  const progetti = data.loss.elenco_aperti.map(progetto => (
    <li key={progetto._id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
      <span className={`min-w-0 flex-1 break-words ${progetto.in_ritardo ? 'font-semibold text-red-700' : ''}`}>{progetto.nome}</span>
      <span className="flex items-center gap-2 text-xs text-gray-600">
        {progetto.leader && <PersonChip name={progetto.leader.name} size={18} />}
        {progetto.fine ? <span className={progetto.in_ritardo ? 'font-semibold text-red-700' : ''}>{progetto.in_ritardo ? 'in ritardo · ' : 'entro '}{formatData(progetto.fine)}</span> : <span>senza scadenza</span>}
      </span>
    </li>
  ))

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={onIndietro} className="rounded-lg border border-warm-border bg-white px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50">← Panoramica</button>
        <h2 className="flex items-center gap-2 text-xl font-bold"><PillarTag sigla={data.pillar.sigla} color={data.pillar.color} /> <span className="text-gray-600 font-normal">{data.pillar.label}</span></h2>
        <span className="text-xs text-gray-500">YTD {String(data.mese).padStart(2, '0')}/{data.anno}</span>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Riquadro
          titolo="KPI/KAI Trend"
          dati={data.kpi}
          descrizione={descriviKpi(data.kpi)}
          onModifica={() => setSemaforo('kpi')}
          figli={fuori}
          vuoto={data.kpi.conteggiati ? `Nessun indicatore fuori target (verde da ${percentuale(soglie.verde)}).` : 'Aggiungi i valori YTD e i target nella scheda KPI / KAI del pilastro.'}
        />
        <Riquadro
          titolo="Loss Reduction Projects"
          dati={data.loss}
          descrizione={descriviLoss(data.loss)}
          onModifica={() => setSemaforo('loss')}
          figli={progetti}
          vuoto="Nessun progetto aperto. I progetti si gestiscono nel Masterplan."
        />
      </div>

      <section aria-label="Hot issues">
        <div className="flex items-center justify-between gap-2 rounded-t-xl bg-slate-600 px-4 py-2 text-white">
          <h3 className="text-base font-bold">Hot issues <span className="text-xs font-normal opacity-90">(da completare prima del prossimo steering)</span></h3>
          <button type="button" onClick={() => setEditor({ issue: null })} className="inline-flex items-center gap-1.5 rounded-lg bg-white px-3 py-1 text-xs font-medium text-gray-800 hover:bg-gray-100"><Plus size={14} /> Nuova hot issue</button>
        </div>
        <div className="rounded-b-xl border border-t-0 border-warm-border bg-white p-4">
          {message && <p role="alert" className="mb-2 text-sm text-red-700">{message}</p>}
          {data.issue.length === 0 && <p className="text-sm text-gray-500">Nessuna hot issue aperta per questo pilastro.</p>}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {data.issue.map(issue => (
              <article key={issue._id} className="flex flex-col gap-2 rounded-sm bg-amber-100 p-3 shadow-md" style={{ borderBottomRightRadius: 28 }}>
                <div className="flex items-start justify-between gap-2">
                  <h4 className="font-semibold break-words">{issue.titolo}</h4>
                  <TipoBadge tipo={issue.tipo} />
                </div>
                {issue.descrizione && <p className="text-sm text-gray-700 whitespace-pre-line break-words" style={{ display: '-webkit-box', WebkitLineClamp: 5, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{issue.descrizione}</p>}
                <div className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-gray-700">
                  {issue.owner && <PersonChip name={issue.owner.name} size={18} />}
                  {issue.scadenza && <span className={issue.scaduta ? 'font-semibold text-red-700' : ''}>{issue.scaduta ? 'scaduta · ' : 'entro '}{formatData(issue.scadenza)}</span>}
                  {issue.collegamento && <span className="font-mono">{issue.collegamento.numero}</span>}
                </div>
                <div className="flex gap-2">
                  <button type="button" onClick={() => setEditor({ issue })} aria-label={`Modifica ${issue.titolo}`} className="rounded border border-amber-300 bg-white/70 px-2 py-0.5 text-xs hover:bg-white">Modifica</button>
                  <button type="button" onClick={() => chiudi(issue)} aria-label={`Chiudi ${issue.titolo}`} className="rounded border border-amber-300 bg-white/70 px-2 py-0.5 text-xs hover:bg-white">Chiudi</button>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {editor && <SteeringIssueEditor issue={editor.issue} pillarId={pilastro._id} pillars={pillars} onClose={() => setEditor(null)} onSave={salvaIssue} />}
      {semaforo && <SteeringSemaforoModal area={semaforo} pilastro={data.pillar} dati={semaforo === 'kpi' ? data.kpi : data.loss} onClose={() => setSemaforo(null)} onSave={salvaSemaforo} />}
    </div>
  )
}
