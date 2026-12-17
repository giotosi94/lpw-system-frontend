import { useCallback, useEffect, useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import api from '../../services/api'
import { useAuth } from '../../context/AuthContext'
import UserPicker from '../UserPicker'
import { Field, PersonChip, errorText, inputClass } from '../masterplan/MasterplanUi'
import SteeringCopilotImport from './SteeringCopilotImport'
import { PillarTag, Semaforo, TipoBadge } from './SteeringUi'
import { formatData, formatDataOra } from './steeringUtils'
import { azioneToPayload, datiToPayload, decisioneToPayload, infoStatoRiunione, personeUguali, validaContenuto, validaDati } from './riunioniUtils'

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

function Agenda({ agenda, congelata }) {
  const vuota = !agenda.pilastri_rossi.length && !agenda.da_decidere.length && !agenda.scadute.length && !agenda.progetti_in_ritardo.length
  return (
    <Card titolo="Ordine del giorno" azioni={<span className="text-xs text-gray-500">{congelata ? 'Fissato alla chiusura della riunione' : 'Aggiornato in tempo reale'}</span>}>
      {vuota && <p className="text-sm text-gray-600">Niente da segnalare: nessun pilastro in rosso, nessuna decisione in sospeso, nessun progetto in ritardo.</p>}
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
    <Card titolo="Semafori alla chiusura della riunione" azioni={<span className="text-xs text-gray-500">Situazione del {formatData(scatto.data)}</span>}>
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

function OwnerCella({ voce, disabilitato, onCambia }) {
  const [scegli, setScegli] = useState(false)
  if (voce.owner) {
    return (
      <span className="flex items-center gap-2"><PersonChip name={voce.owner.name} size={20} />{!disabilitato && <button type="button" onClick={() => { onCambia(null); setScegli(true) }} className="text-xs text-primary hover:underline" aria-label={`Cambia owner di ${voce.testo}`}>Cambia</button>}</span>
    )
  }
  if (scegli && !disabilitato) {
    return <UserPicker value={null} onChange={valore => { onCambia(valore); setScegli(false) }} mode="single" minSearchChars={1} showRoleBadge={false} placeholder="Cerca owner…" />
  }
  return (
    <span className="flex flex-wrap items-center gap-2">
      {voce.owner_testo ? <span className="text-xs text-red-700" title="Non è un utente di LPW o è ambiguo">non trovato: {voce.owner_testo}</span> : <span className="text-gray-400">—</span>}
      {!disabilitato && <button type="button" onClick={() => setScegli(true)} className="text-xs text-primary hover:underline" aria-label={`Scegli owner di ${voce.testo || 'nuova azione'}`}>Scegli owner</button>}
    </span>
  )
}

function ContenutoForm({ riunione, chiusa, pillars, onSalva, onFatta, onSporco }) {
  const [decisioni, setDecisioni] = useState(() => riunione.decisioni.map(voce => ({ ...voce })))
  const [azioni, setAzioni] = useState(() => riunione.azioni.map(voce => ({ ...voce })))
  const [errore, setErrore] = useState('')
  const [occupato, setOccupato] = useState(false)
  const firma = (d, a) => JSON.stringify([d.map(voce => { const p = decisioneToPayload(voce); return p }), a.map(voce => { const { fatta, ...resto } = azioneToPayload(voce); return resto })])
  const sporco = firma(decisioni, azioni) !== firma(riunione.decisioni, riunione.azioni)
  useEffect(() => { onSporco(sporco) }, [sporco, onSporco])

  const cambiaDecisione = (indice, patch) => setDecisioni(lista => lista.map((voce, posizione) => (posizione === indice ? { ...voce, ...patch } : voce)))
  const cambiaAzione = (indice, patch) => setAzioni(lista => lista.map((voce, posizione) => (posizione === indice ? { ...voce, ...patch } : voce)))

  async function segnaFatta(indice, valore) {
    const voce = azioni[indice]
    cambiaAzione(indice, { fatta: valore })
    if (!voce._id) return
    try {
      await onFatta(voce._id, valore)
    } catch (err) {
      cambiaAzione(indice, { fatta: !valore })
      setErrore(err.message)
    }
  }

  async function salva() {
    if (occupato) return
    const problema = validaContenuto(decisioni, azioni)
    if (problema) { setErrore(problema); return }
    setOccupato(true)
    setErrore('')
    try {
      await onSalva({ decisioni: decisioni.map(decisioneToPayload), azioni: azioni.map(azioneToPayload) })
    } catch (err) {
      setErrore(err.message)
      setOccupato(false)
    }
  }

  const selectPilastro = (valore, onChange, etichetta) => (
    <select aria-label={etichetta} value={valore || ''} onChange={event => onChange(event.target.value)} disabled={chiusa} className="w-full rounded-lg border border-warm-border bg-white px-2 py-1 text-sm disabled:bg-gray-100">
      <option value="">Trasversale</option>
      {pillars.map(pilastro => <option key={pilastro._id} value={pilastro._id}>{pilastro.sigla}</option>)}
    </select>
  )

  return (
    <>
      <Card titolo="Decisioni" azioni={!chiusa && <button type="button" onClick={() => setDecisioni(lista => [...lista, { testo: '', pillar_id: '' }])} className="inline-flex items-center gap-1 rounded-lg border border-warm-border bg-white px-3 py-1 text-xs hover:bg-gray-50"><Plus size={13} /> Aggiungi decisione</button>}>
        {decisioni.length === 0 && <p className="text-sm text-gray-500">Nessuna decisione registrata.</p>}
        <ul className="space-y-2">
          {decisioni.map((voce, indice) => (
            <li key={voce._id || `n${indice}`} className="flex flex-wrap items-center gap-2">
              <input aria-label={`Testo della decisione ${indice + 1}`} value={voce.testo} onChange={event => { cambiaDecisione(indice, { testo: event.target.value }); setErrore('') }} disabled={chiusa} maxLength={1000} className={`${inputClass} min-w-[16rem] flex-1 disabled:bg-gray-100`} />
              <div className="w-28">{selectPilastro(voce.pillar_id, valore => cambiaDecisione(indice, { pillar_id: valore }), `Pilastro della decisione ${indice + 1}`)}</div>
              {!chiusa && <button type="button" onClick={() => setDecisioni(lista => lista.filter((_, posizione) => posizione !== indice))} aria-label={`Elimina la decisione ${indice + 1}`} className="rounded p-1.5 text-red-600 hover:bg-red-50"><Trash2 size={15} /></button>}
            </li>
          ))}
        </ul>
      </Card>

      <Card titolo="Azioni" azioni={!chiusa && <button type="button" onClick={() => setAzioni(lista => [...lista, { testo: '', pillar_id: '', owner: null, owner_testo: '', scadenza: '', fatta: false }])} className="inline-flex items-center gap-1 rounded-lg border border-warm-border bg-white px-3 py-1 text-xs hover:bg-gray-50"><Plus size={13} /> Aggiungi azione</button>}>
        {azioni.length === 0 && <p className="text-sm text-gray-500">Nessuna azione registrata.</p>}
        <ul className="space-y-2">
          {azioni.map((voce, indice) => (
            <li key={voce._id || `n${indice}`} className="flex flex-wrap items-center gap-2 rounded-lg border border-warm-border p-2">
              <input type="checkbox" checked={Boolean(voce.fatta)} onChange={event => segnaFatta(indice, event.target.checked)} aria-label={`Azione ${indice + 1} fatta`} title="Segna come fatta" />
              <input aria-label={`Testo dell'azione ${indice + 1}`} value={voce.testo} onChange={event => { cambiaAzione(indice, { testo: event.target.value }); setErrore('') }} disabled={chiusa} maxLength={1000} className={`${inputClass} min-w-[14rem] flex-1 disabled:bg-gray-100 ${voce.fatta ? 'line-through text-gray-500' : ''}`} />
              <div className="w-44"><OwnerCella voce={voce} disabilitato={chiusa} onCambia={owner => cambiaAzione(indice, { owner, owner_testo: owner ? '' : voce.owner_testo })} /></div>
              <input type="date" aria-label={`Scadenza dell'azione ${indice + 1}`} value={voce.scadenza || ''} onChange={event => cambiaAzione(indice, { scadenza: event.target.value })} disabled={chiusa} className="rounded-lg border border-warm-border px-2 py-1 text-sm disabled:bg-gray-100" />
              <div className="w-28">{selectPilastro(voce.pillar_id, valore => cambiaAzione(indice, { pillar_id: valore }), `Pilastro dell'azione ${indice + 1}`)}</div>
              {!chiusa && <button type="button" onClick={() => setAzioni(lista => lista.filter((_, posizione) => posizione !== indice))} aria-label={`Elimina l'azione ${indice + 1}`} className="rounded p-1.5 text-red-600 hover:bg-red-50"><Trash2 size={15} /></button>}
            </li>
          ))}
        </ul>
        {errore && <p role="alert" className="text-sm text-red-700">{errore}</p>}
        {!chiusa && (
          <div className="flex items-center gap-3 border-t pt-3">
            <button type="button" onClick={salva} disabled={!sporco || occupato} className="rounded-lg bg-primary px-4 py-2 text-sm text-white hover:bg-primary-light disabled:opacity-50">{occupato ? 'Salvo...' : 'Salva decisioni e azioni'}</button>
            {sporco && <span className="text-xs text-amber-700">Modifiche non salvate</span>}
          </div>
        )}
      </Card>
    </>
  )
}

function Trascrizione({ riunione, chiusa, onSalva }) {
  const [testo, setTesto] = useState(riunione.trascrizione || '')
  const [errore, setErrore] = useState('')
  const [occupato, setOccupato] = useState(false)
  if (!riunione.trascrizione_visibile) {
    return (
      <Card titolo="Trascrizione">
        <p className="text-sm text-gray-600">{riunione.ha_trascrizione ? 'La trascrizione è stata salvata. ' : ''}Il testo completo è riservato agli amministratori, ai partecipanti e a chi ha creato la riunione.</p>
      </Card>
    )
  }
  const sporco = testo.trim() !== (riunione.trascrizione || '').trim()
  async function salva() {
    if (occupato) return
    setOccupato(true)
    setErrore('')
    try {
      await onSalva(testo)
    } catch (err) {
      setErrore(err.message)
      setOccupato(false)
    }
  }
  return (
    <Card titolo="Trascrizione" azioni={<span className="text-xs text-gray-500">Visibile solo ad amministratori, partecipanti e a chi ha creato la riunione</span>}>
      <textarea aria-label="Testo della trascrizione" value={testo} onChange={event => setTesto(event.target.value)} disabled={chiusa} rows={8} maxLength={300000} placeholder="Incolla qui la trascrizione completa della riunione (facoltativo)" className={`${inputClass} font-mono text-xs disabled:bg-gray-100`} />
      {errore && <p role="alert" className="text-sm text-red-700">{errore}</p>}
      {!chiusa && <div className="flex items-center gap-3"><button type="button" onClick={salva} disabled={!sporco || occupato} className="rounded-lg bg-primary px-4 py-2 text-sm text-white hover:bg-primary-light disabled:opacity-50">{occupato ? 'Salvo...' : 'Salva trascrizione'}</button>{sporco && <span className="text-xs text-amber-700">Modifiche non salvate</span>}</div>}
    </Card>
  )
}

export default function SteeringRiunioneDettaglio({ riunioneId, onIndietro, onVaiHotIssues }) {
  const { isAdmin } = useAuth()
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [messaggio, setMessaggio] = useState('')
  const [errore, setErrore] = useState('')
  const [versioneDati, setVersioneDati] = useState(0)
  const [versioneContenuto, setVersioneContenuto] = useState(0)
  const [versioneTrascrizione, setVersioneTrascrizione] = useState(0)
  const [datiSporchi, setDatiSporchi] = useState(false)
  const [contenutoSporco, setContenutoSporco] = useState(false)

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

  async function salvaContenuto(payload) {
    const res = await chiama(() => api.put(`/steering/riunioni/${riunioneId}/contenuto`, payload), 'Salvataggio non riuscito. Riprova.')
    setData(res.data)
    setVersioneContenuto(valore => valore + 1)
    setMessaggio('Decisioni e azioni salvate.')
  }

  async function segnaFatta(azioneId, fatta) {
    const res = await chiama(() => api.post(`/steering/riunioni/${riunioneId}/azioni/${azioneId}/fatta`, { fatta }), 'Operazione non riuscita.')
    setData(res.data)
  }

  async function salvaTrascrizione(testo) {
    const res = await chiama(() => api.put(`/steering/riunioni/${riunioneId}/trascrizione`, { testo }), 'Salvataggio non riuscito. Riprova.')
    setData(res.data)
    setVersioneTrascrizione(valore => valore + 1)
    setMessaggio('Trascrizione salvata.')
  }

  function applicata(riunione) {
    setData(riunione)
    setVersioneContenuto(valore => valore + 1)
    setMessaggio('')
  }

  async function operazione(percorso, conferma, successo) {
    if (conferma && !window.confirm(conferma)) return
    setErrore('')
    setMessaggio('')
    try {
      const res = await api.post(`/steering/riunioni/${riunioneId}/${percorso}`)
      setData(res.data)
      setVersioneDati(valore => valore + 1)
      setVersioneContenuto(valore => valore + 1)
      setVersioneTrascrizione(valore => valore + 1)
      setMessaggio(successo)
    } catch (err) {
      setErrore(errorText(err, 'Operazione non riuscita.'))
    }
  }

  function chiudi() {
    if (datiSporchi || contenutoSporco) {
      setErrore('Salva prima le modifiche non salvate (dati, decisioni e azioni), poi chiudi la riunione.')
      return
    }
    operazione('chiudi', 'Alla chiusura i semafori vengono fotografati e la riunione non si può più modificare (solo un amministratore può riaprirla). Chiudere?', 'Riunione chiusa: i semafori sono stati fissati.')
  }

  async function elimina() {
    if (!window.confirm('Eliminare questa riunione? Le hot issues create da questa riunione restano nel registro.')) return
    try {
      await api.delete(`/steering/riunioni/${riunioneId}`)
      onIndietro()
    } catch (err) {
      setErrore(errorText(err, 'Eliminazione non riuscita.'))
    }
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
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={onIndietro} className="rounded-lg border border-warm-border bg-white px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50">← Riunioni</button>
        <h2 className="text-xl font-bold">{data.titolo}</h2>
        <span className="text-sm text-gray-600">{formatData(data.data)}</span>
        <span className="rounded-full px-2.5 py-0.5 text-xs font-semibold" style={{ color: stato.color, backgroundColor: stato.background }}>{stato.label}</span>
        <div className="ml-auto flex flex-wrap gap-2">
          {!chiusa && <button type="button" onClick={chiudi} className="rounded-lg bg-primary px-4 py-2 text-sm text-white hover:bg-primary-light">Chiudi riunione</button>}
          {chiusa && isAdmin && <button type="button" onClick={() => operazione('riapri', 'Riaprire la riunione? Lo scatto dei semafori verrà rifatto alla prossima chiusura.', 'Riunione riaperta.')} className="rounded-lg border border-warm-border bg-white px-4 py-2 text-sm hover:bg-gray-50">Riapri</button>}
          {data.puo_eliminare && <button type="button" onClick={elimina} className="rounded-lg border border-red-200 bg-white px-4 py-2 text-sm text-red-700 hover:bg-red-50">Elimina</button>}
        </div>
      </div>
      {chiusa && <p className="text-sm text-gray-600">Chiusa il {formatDataOra(data.chiusa_il)}{data.chiusa_da ? ` da ${data.chiusa_da}` : ''}. Resta possibile solo segnare le azioni come fatte.</p>}
      {messaggio && <p role="status" className="text-sm text-green-700">{messaggio}</p>}
      {errore && <p role="alert" className="text-sm text-red-700">{errore}</p>}

      <DatiForm key={`dati-${versioneDati}`} riunione={data} chiusa={chiusa} onSalva={salvaDati} onSporco={setDatiSporchi} />
      <Agenda agenda={data.agenda} congelata={data.agenda_congelata} />
      {!chiusa && (
        <SteeringCopilotImport
          riunioneId={riunioneId}
          data={data.data}
          bloccoMessaggio={contenutoSporco ? 'Hai modifiche non salvate a decisioni e azioni: salvale prima di aggiungere altro.' : ''}
          onApplicato={applicata}
        />
      )}
      {data.riepilogo && (
        <Card titolo="Riepilogo"><p className="whitespace-pre-line text-sm text-gray-800">{data.riepilogo}</p></Card>
      )}
      <ContenutoForm key={`contenuto-${versioneContenuto}`} riunione={data} chiusa={chiusa} pillars={data.pillars} onSalva={salvaContenuto} onFatta={segnaFatta} onSporco={setContenutoSporco} />
      <Card titolo="Hot issues create da questa riunione" azioni={<button type="button" onClick={onVaiHotIssues} className="rounded-lg border border-warm-border bg-white px-3 py-1 text-xs hover:bg-gray-50">Apri il registro</button>}>
        {data.hot_issues.length === 0 && <p className="text-sm text-gray-500">Nessuna hot issue creata da questa riunione.</p>}
        <ul className="space-y-1.5 text-sm">
          {data.hot_issues.map(voce => (
            <li key={voce._id} className="flex flex-wrap items-center gap-x-3">
              <span className="w-16"><PillarTag sigla={voce.pillar_sigla} color={voce.pillar_color} /></span>
              <span className={`font-medium ${voce.chiusa ? 'text-gray-500 line-through' : ''}`}>{voce.titolo}</span>
              <TipoBadge tipo={voce.tipo} />
              {voce.owner && <PersonChip name={voce.owner.name} size={18} />}
              {voce.scadenza && <span className="text-xs text-gray-600">entro {formatData(voce.scadenza)}</span>}
              {voce.chiusa && <span className="text-xs text-gray-500">chiusa</span>}
            </li>
          ))}
        </ul>
      </Card>
      <Trascrizione key={`trascrizione-${versioneTrascrizione}`} riunione={data} chiusa={chiusa} onSalva={salvaTrascrizione} />
      {chiusa && data.scatto && <Scatto scatto={data.scatto} />}
    </div>
  )
}
