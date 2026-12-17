import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Trash2 } from 'lucide-react'
import api from '../../services/api'
import { useAuth } from '../../context/AuthContext'
import { useAllConfigurations } from '../../hooks/useConfigurations'
import UserPicker from '../UserPicker'
import { Field, PersonChip, errorText, inputClass } from '../masterplan/MasterplanUi'
import SteeringActionPlanModal from './SteeringActionPlanModal'
import SteeringCopilotImport from './SteeringCopilotImport'
import SteeringIssueEditor from './SteeringIssueEditor'
import SteeringNote, { ListaPerPilastro, SelectPilastro } from './SteeringNote'
import SteeringPuntoModal from './SteeringPuntoModal'
import { PillarTag, Semaforo } from './SteeringUi'
import { formatData, formatDataOra } from './steeringUtils'
import { datiToPayload, infoStatoRiunione, personeUguali, validaDati } from './riunioniUtils'

function Card({ titolo, children, azioni }) {
  return (
    <section className="lpw-card p-4 space-y-3" aria-label={titolo}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="lpw-section-title flex-1">{titolo}</h3>
        {azioni}
      </div>
      {children}
    </section>
  )
}

function Agenda({ agenda }) {
  const vuota = !agenda.pilastri_rossi.length && !agenda.da_decidere.length && !agenda.scadute.length && !agenda.progetti_in_ritardo.length
  return (
    <Card titolo="Ordine del giorno">
      {vuota && <p className="text-sm text-gray-600">Niente da segnalare.</p>}
      {agenda.pilastri_rossi.length > 0 && (
        <div>
          <h4 className="mb-1 text-sm font-semibold">Pilastri in rosso</h4>
          <ul className="space-y-1.5 text-sm">
            {agenda.pilastri_rossi.map(voce => (
              <li key={voce.pillar._id} className="flex flex-wrap items-baseline gap-x-3">
                <span className="w-16"><PillarTag sigla={voce.pillar.sigla} color={voce.pillar.color} label={voce.pillar.label} /></span>
                <span className="flex items-center gap-1.5"><Semaforo colore="rosso" size={12} />{voce.motivi.join(' e ')}</span>
                {voce.kpi.conteggiati ? <span className="text-xs text-gray-600">KPI: {voce.kpi.in_target} su {voce.kpi.conteggiati} in target</span> : null}
                {voce.loss.aperti ? <span className="text-xs text-gray-600">Progetti: {voce.loss.aperti} aperti, {voce.loss.in_ritardo} in ritardo</span> : null}
                {(voce.kpi.commento || voce.loss.commento) && <span className="text-xs italic text-gray-600">“{voce.kpi.commento || voce.loss.commento}”</span>}
              </li>
            ))}
          </ul>
        </div>
      )}
      {agenda.da_decidere.length > 0 && (
        <div>
          <h4 className="mb-1 text-sm font-semibold">Hot issues da decidere</h4>
          <ul className="space-y-1 text-sm">
            {agenda.da_decidere.map(voce => (
              <li key={voce._id} className="flex flex-wrap items-center gap-x-3">
                <span className="w-16"><PillarTag sigla={voce.pillar_sigla} color={voce.pillar_color} /></span>
                <span className="font-medium">{voce.titolo}</span>
                {voce.owner && <PersonChip name={voce.owner.name} size={18} />}
                {voce.scadenza && <span className={`text-xs ${voce.scaduta ? 'font-semibold text-red-700' : 'text-gray-600'}`}>{voce.scaduta ? 'scaduta · ' : 'entro '}{formatData(voce.scadenza)}</span>}
              </li>
            ))}
          </ul>
        </div>
      )}
      {agenda.scadute.length > 0 && (
        <div>
          <h4 className="mb-1 text-sm font-semibold">Hot issues scadute</h4>
          <ul className="space-y-1 text-sm">
            {agenda.scadute.map(voce => (
              <li key={voce._id} className="flex flex-wrap items-center gap-x-3">
                <span className="w-16"><PillarTag sigla={voce.pillar_sigla} color={voce.pillar_color} /></span>
                <span className="font-medium">{voce.titolo}</span>
                <span className="text-xs font-semibold text-red-700">scaduta · {formatData(voce.scadenza)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {agenda.progetti_in_ritardo.length > 0 && (
        <div>
          <h4 className="mb-1 text-sm font-semibold">Progetti in ritardo</h4>
          <ul className="space-y-1 text-sm">
            {agenda.progetti_in_ritardo.map(voce => (
              <li key={voce.pillar._id} className="flex items-center gap-x-3"><span className="w-16"><PillarTag sigla={voce.pillar.sigla} color={voce.pillar.color} /></span><span>{voce.in_ritardo} su {voce.aperti} aperti</span></li>
            ))}
          </ul>
        </div>
      )}
    </Card>
  )
}

function Scatto({ scatto }) {
  return (
    <Card titolo="Semafori alla chiusura" azioni={<span className="text-xs text-gray-500">{formatData(scatto.data)}</span>}>
      <div className="overflow-x-auto">
        <table className="w-full text-sm" aria-label="Scatto dei semafori">
          <thead><tr className="text-left text-gray-500"><th className="py-1.5 pr-3">Pilastro</th><th className="py-1.5 pr-3">KPI/KAI</th><th className="py-1.5 pr-3">Loss Reduction</th><th className="py-1.5">Hot issues aperte</th></tr></thead>
          <tbody>
            {scatto.righe.map(riga => (
              <tr key={riga.pillar._id} className="border-t border-warm-border align-top">
                <td className="py-1.5 pr-3"><PillarTag sigla={riga.pillar.sigla} color={riga.pillar.color} label={riga.pillar.label} /></td>
                <td className="py-1.5 pr-3"><span className="flex items-center gap-1.5"><Semaforo colore={riga.kpi.colore} size={12} />{riga.kpi.conteggiati ? `${riga.kpi.in_target} su ${riga.kpi.conteggiati}` : 'nessun dato'}{riga.kpi.forzato && <span className="rounded bg-amber-100 px-1 text-[10px] uppercase text-amber-800">forzato</span>}</span>{riga.kpi.commento && <span className="block text-xs italic text-gray-600">“{riga.kpi.commento}”</span>}</td>
                <td className="py-1.5 pr-3"><span className="flex items-center gap-1.5"><Semaforo colore={riga.loss.colore} size={12} />{riga.loss.aperti ? `${riga.loss.aperti} aperti, ${riga.loss.in_ritardo} in ritardo` : 'nessun progetto'}{riga.loss.forzato && <span className="rounded bg-amber-100 px-1 text-[10px] uppercase text-amber-800">forzato</span>}</span>{riga.loss.commento && <span className="block text-xs italic text-gray-600">“{riga.loss.commento}”</span>}</td>
                <td className="py-1.5">{riga.issue_aperte}{riga.issue_decisioni ? ` (${riga.issue_decisioni} da decidere)` : ''}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  )
}

function DatiForm({ riunione, chiusa, onSalva, onSporco }) {
  const [dati, setDati] = useState(() => ({ titolo: riunione.titolo, data: riunione.data, presenti: riunione.presenti, note: riunione.note }))
  const [errore, setErrore] = useState('')
  const [occupato, setOccupato] = useState(false)
  const sporco = dati.titolo !== riunione.titolo || dati.data !== riunione.data || dati.note !== riunione.note || !personeUguali(dati.presenti, riunione.presenti)
  useEffect(() => { onSporco(sporco) }, [sporco, onSporco])

  async function salva(event) {
    event.preventDefault()
    if (occupato) return
    const problema = validaDati(dati)
    if (problema) { setErrore(problema); return }
    setOccupato(true)
    setErrore('')
    try {
      await onSalva(datiToPayload(dati))
    } catch (err) {
      setErrore(err.message)
      setOccupato(false)
    }
  }

  return (
    <Card titolo="Dati della riunione">
      <form onSubmit={salva} className="space-y-3">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_180px]">
          <Field label="Titolo *"><input value={dati.titolo} onChange={event => { setDati({ ...dati, titolo: event.target.value }); setErrore('') }} disabled={chiusa} maxLength={150} className={`${inputClass} disabled:bg-gray-100`} /></Field>
          <Field label="Data *"><input type="date" value={dati.data} onChange={event => { setDati({ ...dati, data: event.target.value }); setErrore('') }} disabled={chiusa} className={`${inputClass} disabled:bg-gray-100`} /></Field>
        </div>
        <div>
          <span className="mb-1 block text-xs font-medium text-gray-600">Presenti</span>
          {chiusa
            ? <div className="flex flex-wrap gap-3">{dati.presenti.length ? dati.presenti.map(persona => <PersonChip key={persona.id} name={persona.name} />) : <span className="text-sm text-gray-500">Nessuno indicato</span>}</div>
            : <UserPicker value={dati.presenti} onChange={valore => setDati({ ...dati, presenti: Array.isArray(valore) ? valore : [] })} mode="multi" minSearchChars={1} showRoleBadge={false} placeholder="Cerca per nome o email…" />}
        </div>
        <Field label="Note"><textarea value={dati.note} onChange={event => setDati({ ...dati, note: event.target.value })} disabled={chiusa} rows={2} maxLength={3000} className={`${inputClass} disabled:bg-gray-100`} /></Field>
        {errore && <p role="alert" className="text-sm text-red-700">{errore}</p>}
        {!chiusa && <div className="flex items-center gap-3"><button type="submit" disabled={!sporco || occupato} className="rounded-lg bg-primary px-4 py-2 text-sm text-white hover:bg-primary-light disabled:opacity-50">{occupato ? 'Salvo...' : 'Salva dati'}</button>{sporco && <span className="text-xs text-amber-700">Modifiche non salvate</span>}</div>}
      </form>
    </Card>
  )
}

function Aggiungi({ etichetta, bottone, pillars, onAggiungi }) {
  const [testo, setTesto] = useState('')
  const [pillarId, setPillarId] = useState('')
  const [occupato, setOccupato] = useState(false)
  const [errore, setErrore] = useState('')
  async function invia(event) {
    event.preventDefault()
    if (!testo.trim() || occupato) return
    setOccupato(true)
    setErrore('')
    try {
      await onAggiungi(testo, pillarId)
      setTesto('')
    } catch (err) {
      setErrore(err.message)
    } finally {
      setOccupato(false)
    }
  }
  return (
    <form onSubmit={invia} className="flex flex-wrap items-center gap-2">
      <input aria-label={etichetta} value={testo} onChange={event => { setTesto(event.target.value); setErrore('') }} maxLength={1000} className={`${inputClass} min-w-[16rem] flex-1`} />
      <SelectPilastro valore={pillarId} pillars={pillars} onChange={setPillarId} etichetta={`Pilastro: ${etichetta}`} />
      <button type="submit" disabled={!testo.trim() || occupato} className="rounded-lg border border-warm-border bg-white px-4 py-2 text-sm hover:bg-gray-50 disabled:opacity-50">{bottone}</button>
      {errore && <p role="alert" className="w-full text-sm text-red-700">{errore}</p>}
    </form>
  )
}

export default function SteeringRiunioneDettaglio({ riunioneId, onIndietro }) {
  const { isAdmin } = useAuth()
  const { configs } = useAllConfigurations()
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [messaggio, setMessaggio] = useState('')
  const [errore, setErrore] = useState('')
  const [versioneDati, setVersioneDati] = useState(0)
  const [datiSporchi, setDatiSporchi] = useState(false)
  const [validazione, setValidazione] = useState(null)
  const [puntoAttivo, setPuntoAttivo] = useState(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const res = await api.get(`/steering/riunioni/${riunioneId}`)
      setData(res.data)
    } catch (err) {
      setError(errorText(err, 'Impossibile caricare la riunione.'))
    } finally {
      setLoading(false)
    }
  }, [riunioneId])

  useEffect(() => { load() }, [load])

  async function chiama(richiesta, fallback) {
    try {
      return await richiesta()
    } catch (err) {
      throw new Error(errorText(err, fallback))
    }
  }

  async function salvaDati(payload) {
    const res = await chiama(() => api.put(`/steering/riunioni/${riunioneId}`, payload), 'Salvataggio non riuscito. Riprova.')
    setData(res.data)
    setVersioneDati(valore => valore + 1)
    setMessaggio('Dati salvati.')
  }

  async function aggiungi(percorso, testo, pillarId) {
    const res = await chiama(() => api.post(`/steering/riunioni/${riunioneId}/${percorso}`, { testo, pillar_id: pillarId || null }), 'Aggiunta non riuscita. Riprova.')
    setData(res.data)
    setMessaggio('')
  }

  async function assegnaPilastro(elemento, ids, pillarId) {
    const res = await chiama(() => api.put(`/steering/riunioni/${riunioneId}/pilastro`, { elemento, ids, pillar_id: pillarId || null }), 'Assegnazione non riuscita. Riprova.')
    setData(res.data)
    setMessaggio('')
  }

  async function assegnaRiga(elemento, id, pillarId) {
    setErrore('')
    try {
      await assegnaPilastro(elemento, [id], pillarId)
    } catch (err) {
      setErrore(err.message)
    }
  }

  async function salvaDaPunto(percorso, punto, payload) {
    const res = await chiama(() => api.post(`/steering/riunioni/${riunioneId}/punti/${punto._id}/${percorso}`, payload), 'Operazione non riuscita. Riprova.')
    setData(res.data)
    setPuntoAttivo(null)
    setMessaggio({ 'hot-issue': 'Hot issue creata.', decisione: 'Decisione aggiunta.', azione: 'Azione aggiunta.' }[percorso])
  }

  async function rimuovi(percorso, conferma) {
    if (conferma && !window.confirm(conferma)) return
    setErrore('')
    try {
      const res = await api.delete(`/steering/riunioni/${riunioneId}/${percorso}`)
      setData(res.data)
      setMessaggio('')
    } catch (err) {
      setErrore(errorText(err, 'Eliminazione non riuscita.'))
    }
  }

  async function operazione(percorso, conferma, successo) {
    if (conferma && !window.confirm(conferma)) return
    setErrore('')
    setMessaggio('')
    try {
      const res = await api.post(`/steering/riunioni/${riunioneId}/${percorso}`)
      setData(res.data)
      setVersioneDati(valore => valore + 1)
      setMessaggio(successo)
    } catch (err) {
      setErrore(errorText(err, 'Operazione non riuscita.'))
    }
  }

  function chiudi() {
    if (datiSporchi) {
      setErrore('Salva prima i dati della riunione, poi chiudi.')
      return
    }
    operazione('chiudi', 'Alla chiusura i semafori vengono fotografati e la riunione non si può più modificare. Chiudere?', 'Riunione chiusa.')
  }

  async function elimina() {
    if (!window.confirm('Eliminare questa riunione? Gli Action Plan creati restano.')) return
    try {
      await api.delete(`/steering/riunioni/${riunioneId}`)
      onIndietro()
    } catch (err) {
      setErrore(errorText(err, 'Eliminazione non riuscita.'))
    }
  }

  async function actionPlanCreato(numero) {
    setValidazione(null)
    setMessaggio(`${numero} creato.`)
    setErrore('')
    await load()
  }

  if (loading && !data) return <div className="lpw-card p-12 text-center text-gray-400">Caricamento riunione...</div>
  if (error && !data) {
    return (
      <div role="alert" className="lpw-card p-8 text-center space-y-3">
        <p className="text-sm text-red-700">{error}</p>
        <div className="flex justify-center gap-2"><button type="button" onClick={load} className="rounded-lg border px-4 py-2 text-sm hover:bg-gray-50">Riprova</button><button type="button" onClick={onIndietro} className="rounded-lg border px-4 py-2 text-sm hover:bg-gray-50">← Riunioni</button></div>
      </div>
    )
  }

  const chiusa = data.stato === 'chiusa'
  const stato = infoStatoRiunione(data.stato)

  const rigaDecisione = voce => (
    <li key={voce._id} className="flex items-start gap-2 text-sm">
      <span className="flex-1 break-words">{voce.testo}</span>
      <SelectPilastro valore={voce.pillar_id} pillars={data.pillars} onChange={valore => assegnaRiga('decisioni', voce._id, valore)} etichetta={`Pilastro della decisione: ${voce.testo}`} disabilitato={chiusa} />
      {!chiusa && <button type="button" onClick={() => rimuovi(`decisioni/${voce._id}`)} aria-label={`Elimina la decisione: ${voce.testo}`} className="rounded p-1 text-red-600 hover:bg-red-50"><Trash2 size={15} /></button>}
    </li>
  )

  const rigaAzione = voce => (
    <li key={voce._id} className="flex flex-wrap items-center gap-3 rounded-lg border border-warm-border px-3 py-2 text-sm">
      <span className="min-w-[14rem] flex-1 break-words">
        {voce.testo}
        {voce.owner_testo && <span className="ml-2 text-xs text-gray-500">{voce.owner_testo}</span>}
      </span>
      <SelectPilastro valore={voce.pillar_id} pillars={data.pillars} onChange={valore => assegnaRiga('azioni', voce._id, valore)} etichetta={`Pilastro dell'azione: ${voce.testo}`} />
      {voce.action_plan ? (
        <span className="flex items-center gap-2">
          {voce.action_plan.trovato
            ? <Link to={`/action-plan?open=${voce.action_plan.id}`} className="font-mono font-semibold text-primary hover:underline" title={voce.action_plan.titolo}>{voce.action_plan.numero}</Link>
            : <span className="font-mono text-red-700" title="L'Action Plan non esiste più">{voce.action_plan.numero} · non trovato</span>}
          {voce.action_plan.trovato && voce.action_plan.stato && <span className={`text-xs ${voce.action_plan.chiuso ? 'text-green-700' : 'text-gray-600'}`}>{voce.action_plan.stato}</span>}
        </span>
      ) : (
        <button type="button" onClick={() => setValidazione(voce)} aria-label={`Crea Action Plan: ${voce.testo}`} className="rounded-lg border border-warm-border bg-white px-3 py-1.5 text-xs font-medium hover:bg-gray-50">Crea Action Plan</button>
      )}
      {!chiusa && <button type="button" onClick={() => rimuovi(`azioni/${voce._id}`, voce.action_plan ? 'Eliminare l’azione dalla riunione? L’Action Plan resta.' : null)} aria-label={`Elimina l'azione: ${voce.testo}`} className="rounded p-1 text-red-600 hover:bg-red-50"><Trash2 size={15} /></button>}
    </li>
  )

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={onIndietro} className="rounded-lg border border-warm-border bg-white px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50">← Riunioni</button>
        <h2 className="text-xl font-bold">{data.titolo}</h2>
        <span className="text-sm text-gray-600">{formatData(data.data)}</span>
        <span className="rounded-full px-2.5 py-0.5 text-xs font-semibold" style={{ color: stato.color, backgroundColor: stato.background }}>{stato.label}</span>
        <div className="ml-auto flex flex-wrap gap-2">
          {!chiusa && <button type="button" onClick={chiudi} className="rounded-lg bg-primary px-4 py-2 text-sm text-white hover:bg-primary-light">Chiudi riunione</button>}
          {chiusa && isAdmin && <button type="button" onClick={() => operazione('riapri', 'Riaprire la riunione?', 'Riunione riaperta.')} className="rounded-lg border border-warm-border bg-white px-4 py-2 text-sm hover:bg-gray-50">Riapri</button>}
          {data.puo_eliminare && <button type="button" onClick={elimina} className="rounded-lg border border-red-200 bg-white px-4 py-2 text-sm text-red-700 hover:bg-red-50">Elimina</button>}
        </div>
      </div>
      {chiusa && <p className="text-sm text-gray-600">Chiusa il {formatDataOra(data.chiusa_il)}{data.chiusa_da ? ` da ${data.chiusa_da}` : ''}.</p>}
      {messaggio && <p role="status" className="text-sm text-green-700">{messaggio}</p>}
      {errore && <p role="alert" className="text-sm text-red-700">{errore}</p>}

      <DatiForm key={`dati-${versioneDati}`} riunione={data} chiusa={chiusa} onSalva={salvaDati} onSporco={setDatiSporchi} />
      <Agenda agenda={data.agenda} />
      {!chiusa && <SteeringCopilotImport riunioneId={riunioneId} onImportato={riunione => { setData(riunione); setMessaggio('') }} />}
      {data.sezioni.length > 0 && (
        <SteeringNote
          riunione={data}
          chiusa={chiusa}
          onAssegna={(ids, pillarId) => assegnaPilastro('argomenti', ids, pillarId)}
          onElimina={() => rimuovi('note', 'Eliminare tutte le note di questa riunione?')}
          onEsito={(tipo, punto, sezione) => setPuntoAttivo({ tipo, punto, sezione })}
        />
      )}

      <Card titolo="Decisioni">
        {data.decisioni.length === 0 && <p className="text-sm text-gray-500">Nessuna decisione.</p>}
        {data.decisioni.length > 0 && <ListaPerPilastro voci={data.decisioni} pillars={data.pillars} render={rigaDecisione} />}
        {!chiusa && <Aggiungi etichetta="Nuova decisione" bottone="Aggiungi decisione" pillars={data.pillars} onAggiungi={(testo, pillarId) => aggiungi('decisioni', testo, pillarId)} />}
      </Card>

      <Card titolo="Azioni">
        {data.azioni.length === 0 && <p className="text-sm text-gray-500">Nessuna azione.</p>}
        {data.azioni.length > 0 && <ListaPerPilastro voci={data.azioni} pillars={data.pillars} render={rigaAzione} />}
        {!chiusa && <Aggiungi etichetta="Nuova azione" bottone="Aggiungi azione" pillars={data.pillars} onAggiungi={(testo, pillarId) => aggiungi('azioni', testo, pillarId)} />}
      </Card>

      {chiusa && data.scatto && <Scatto scatto={data.scatto} />}
      {validazione && <SteeringActionPlanModal key={validazione._id} riunione={data} azione={validazione} pillars={data.pillars} stati={configs.stato_ap || []} onClose={() => setValidazione(null)} onCreato={actionPlanCreato} />}
      {puntoAttivo && puntoAttivo.tipo === 'hot-issue' && (
        <SteeringIssueEditor
          issue={null}
          iniziale={{ titolo: puntoAttivo.sezione.titolo.slice(0, 200), descrizione: puntoAttivo.punto.testo.slice(0, 3000), pillar_id: puntoAttivo.sezione.pillar_id || '' }}
          sottotitolo={`Dall'argomento: ${puntoAttivo.sezione.titolo}`}
          pillarId=""
          pillars={data.pillars}
          onClose={() => setPuntoAttivo(null)}
          onSave={payload => salvaDaPunto('hot-issue', puntoAttivo.punto, payload)}
        />
      )}
      {puntoAttivo && puntoAttivo.tipo !== 'hot-issue' && (
        <SteeringPuntoModal
          tipo={puntoAttivo.tipo}
          sezione={puntoAttivo.sezione}
          punto={puntoAttivo.punto}
          pillars={data.pillars}
          onClose={() => setPuntoAttivo(null)}
          onConferma={payload => salvaDaPunto(puntoAttivo.tipo, puntoAttivo.punto, payload)}
        />
      )}
    </div>
  )
}
