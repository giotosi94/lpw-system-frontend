import { useEffect, useState } from 'react'
import api from '../../services/api'
import { PersonChip, errorText, inputClass } from '../masterplan/MasterplanUi'
import { formatData } from './steeringUtils'
import { contaSelezionate, costruisciApplica, riepilogoApplicazione, stateIniziale } from './riunioniUtils'

function SelectPilastro({ valore, pillars, onChange, etichetta }) {
  return (
    <select aria-label={etichetta} value={valore} onChange={event => onChange(event.target.value)} className="w-full rounded-lg border border-warm-border bg-white px-2 py-1 text-sm">
      <option value="">Trasversale</option>
      {pillars.map(pilastro => <option key={pilastro._id} value={pilastro._id}>{pilastro.sigla}</option>)}
    </select>
  )
}

function Avvisi({ voce }) {
  if (!voce.avvisi || voce.avvisi.length === 0) return null
  return <span className="ml-1 cursor-help font-bold text-amber-700" title={voce.avvisi.join(' · ')} aria-label={`Avvisi: ${voce.avvisi.join('. ')}`}>!</span>
}

function Owner({ voce }) {
  if (voce.owner) return <PersonChip name={voce.owner.name} size={20} />
  if (voce.owner_testo) return <span className="text-xs text-red-700" title="Non è un utente di LPW o è ambiguo: lo scegli dopo, dalla modifica">non trovato: {voce.owner_testo}</span>
  return <span className="text-gray-400">—</span>
}

function Sezione({ titolo, quante, tutte, onTutte, children }) {
  return (
    <section className="rounded-lg border border-warm-border" aria-label={titolo}>
      <div className="flex items-center justify-between gap-2 border-b border-warm-border bg-background/50 px-3 py-2">
        <h4 className="text-sm font-semibold">{titolo} <span className="font-normal text-gray-500">({quante})</span></h4>
        {quante > 0 && (
          <label className="inline-flex items-center gap-2 text-xs text-gray-600">
            <input type="checkbox" checked={tutte} onChange={event => onTutte(event.target.checked)} aria-label={`Seleziona tutte: ${titolo}`} /> Tutte
          </label>
        )}
      </div>
      {quante === 0 ? <p className="px-3 py-3 text-sm text-gray-500">Nessuna voce trovata in questa sezione.</p> : children}
    </section>
  )
}

export default function SteeringCopilotImport({ riunioneId, data, bloccoMessaggio, onApplicato }) {
  const [prompt, setPrompt] = useState('')
  const [promptErrore, setPromptErrore] = useState('')
  const [copiato, setCopiato] = useState(false)
  const [testo, setTesto] = useState('')
  const [anteprima, setAnteprima] = useState(null)
  const [selezione, setSelezione] = useState(null)
  const [errore, setErrore] = useState('')
  const [esito, setEsito] = useState('')
  const [occupato, setOccupato] = useState(false)

  useEffect(() => {
    let attivo = true
    api.get('/steering/riunioni/prompt-copilot')
      .then(res => { if (attivo) setPrompt(res.data.prompt || '') })
      .catch(err => { if (attivo) setPromptErrore(errorText(err, 'Impossibile caricare il prompt.')) })
    return () => { attivo = false }
  }, [])

  async function copia() {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) await navigator.clipboard.writeText(prompt)
      else throw new Error('clipboard non disponibile')
    } catch {
      const area = document.createElement('textarea')
      area.value = prompt
      area.setAttribute('readonly', '')
      area.style.position = 'fixed'
      area.style.opacity = '0'
      document.body.appendChild(area)
      area.select()
      document.execCommand('copy')
      document.body.removeChild(area)
    }
    setCopiato(true)
    setTimeout(() => setCopiato(false), 2500)
  }

  async function analizza() {
    if (!testo.trim() || occupato) return
    setOccupato(true)
    setErrore('')
    setEsito('')
    try {
      const res = await api.post('/steering/riunioni/analizza', { testo, data })
      setAnteprima(res.data)
      setSelezione(stateIniziale(res.data))
    } catch (err) {
      setAnteprima(null)
      setSelezione(null)
      setErrore(errorText(err, 'Impossibile leggere il testo. Riprova.'))
    } finally {
      setOccupato(false)
    }
  }

  function annulla() {
    setAnteprima(null)
    setSelezione(null)
    setErrore('')
  }

  function cambia(lista, indice, patch) {
    setSelezione(corrente => ({ ...corrente, [lista]: corrente[lista].map((voce, posizione) => (posizione === indice ? { ...voce, ...patch } : voce)) }))
  }

  function tutte(lista, valore) {
    setSelezione(corrente => ({ ...corrente, [lista]: corrente[lista].map(voce => ({ ...voce, inclusa: valore })) }))
  }

  async function applica() {
    if (occupato || !anteprima || bloccoMessaggio) return
    setOccupato(true)
    setErrore('')
    try {
      const res = await api.post(`/steering/riunioni/${riunioneId}/applica`, costruisciApplica(anteprima, selezione))
      setEsito(riepilogoApplicazione(res.data))
      setAnteprima(null)
      setSelezione(null)
      setTesto('')
      onApplicato(res.data.riunione)
    } catch (err) {
      setErrore(errorText(err, 'Operazione non riuscita. Riprova.'))
    } finally {
      setOccupato(false)
    }
  }

  const pillars = anteprima ? anteprima.pillars : []
  const selezionate = selezione ? contaSelezionate(selezione) : 0
  const tuttaSezione = lista => Boolean(selezione) && selezione[lista].length > 0 && selezione[lista].every(voce => voce.inclusa)

  return (
    <section className="lpw-card p-4 space-y-4" aria-label="Importa da Copilot">
      <div>
        <h3 className="lpw-section-title">Importa il riepilogo di Copilot</h3>
        <p className="mt-2 text-sm text-gray-600">Copilot riassume la riunione, tu incolli qui il testo e LPW lo legge. Prima di salvare vedi un’anteprima e scegli cosa tenere.</p>
      </div>

      <details className="rounded-lg border border-warm-border">
        <summary className="cursor-pointer px-3 py-2 text-sm font-medium">1. Copia il prompt da dare a Copilot</summary>
        <div className="space-y-2 border-t border-warm-border p-3">
          {promptErrore && <p role="alert" className="text-sm text-red-700">{promptErrore}</p>}
          <textarea readOnly value={prompt} rows={12} aria-label="Prompt per Copilot" className={`${inputClass} font-mono text-xs`} />
          <div className="flex items-center gap-3">
            <button type="button" onClick={copia} disabled={!prompt} className="rounded-lg border border-warm-border bg-white px-3 py-1.5 text-sm hover:bg-gray-50 disabled:opacity-50">Copia il prompt</button>
            {copiato && <span role="status" className="text-sm text-green-700">Prompt copiato.</span>}
          </div>
          <p className="text-xs text-gray-500">In Teams apri la riunione, chiedi a Copilot di riassumerla incollando questo prompt, poi copia la sua risposta.</p>
        </div>
      </details>

      <div className="space-y-2">
        <label className="block text-sm font-medium" htmlFor="copilot-testo">2. Incolla qui la risposta di Copilot</label>
        <textarea id="copilot-testo" value={testo} onChange={event => setTesto(event.target.value)} rows={8} maxLength={60000} placeholder="## Riepilogo ... ## Decisioni ... ## Azioni ... ## Nuove hot issues ..." className={`${inputClass} font-mono text-xs`} />
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" onClick={analizza} disabled={!testo.trim() || occupato} className="rounded-lg bg-primary px-4 py-2 text-sm text-white hover:bg-primary-light disabled:opacity-50">{occupato && !anteprima ? 'Lettura...' : 'Analizza il testo'}</button>
          {esito && <span role="status" className="text-sm text-green-700">{esito}</span>}
        </div>
        {errore && <p role="alert" className="text-sm text-red-700">{errore}</p>}
      </div>

      {anteprima && selezione && (
        <div className="space-y-3" aria-label="Anteprima">
          <h4 className="text-sm font-semibold">3. Controlla e scegli cosa aggiungere alla riunione</h4>
          {anteprima.avvisi.length > 0 && (
            <ul className="list-disc rounded-lg border border-amber-300 bg-amber-50 py-2 pl-7 pr-3 text-xs text-amber-900">
              {anteprima.avvisi.map((avviso, indice) => <li key={indice}>{avviso}</li>)}
            </ul>
          )}

          {anteprima.riepilogo && (
            <label className="flex items-start gap-2 rounded-lg border border-warm-border p-3 text-sm">
              <input type="checkbox" checked={selezione.riepilogo} onChange={event => setSelezione({ ...selezione, riepilogo: event.target.checked })} className="mt-1" aria-label="Salva il riepilogo" />
              <span><span className="font-semibold">Riepilogo</span><span className="mt-1 block whitespace-pre-line text-gray-700">{anteprima.riepilogo}</span></span>
            </label>
          )}

          <Sezione titolo="Decisioni" quante={anteprima.decisioni.length} tutte={tuttaSezione('decisioni')} onTutte={valore => tutte('decisioni', valore)}>
            <ul className="divide-y divide-warm-border">
              {anteprima.decisioni.map((voce, indice) => (
                <li key={indice} className={`flex flex-wrap items-center gap-3 px-3 py-2 text-sm ${selezione.decisioni[indice].inclusa ? '' : 'opacity-50'}`}>
                  <input type="checkbox" checked={selezione.decisioni[indice].inclusa} onChange={event => cambia('decisioni', indice, { inclusa: event.target.checked })} aria-label={`Aggiungi decisione: ${voce.testo}`} />
                  <span className="min-w-0 flex-1 break-words">{voce.testo}<Avvisi voce={voce} /></span>
                  <div className="w-28"><SelectPilastro valore={selezione.decisioni[indice].pillar_id} pillars={pillars} onChange={valore => cambia('decisioni', indice, { pillar_id: valore })} etichetta={`Pilastro della decisione: ${voce.testo}`} /></div>
                </li>
              ))}
            </ul>
          </Sezione>

          <Sezione titolo="Azioni" quante={anteprima.azioni.length} tutte={tuttaSezione('azioni')} onTutte={valore => tutte('azioni', valore)}>
            <ul className="divide-y divide-warm-border">
              {anteprima.azioni.map((voce, indice) => (
                <li key={indice} className={`flex flex-wrap items-center gap-3 px-3 py-2 text-sm ${selezione.azioni[indice].inclusa ? '' : 'opacity-50'}`}>
                  <input type="checkbox" checked={selezione.azioni[indice].inclusa} onChange={event => cambia('azioni', indice, { inclusa: event.target.checked })} aria-label={`Aggiungi azione: ${voce.testo}`} />
                  <span className="min-w-0 flex-1 break-words">{voce.testo}<Avvisi voce={voce} /></span>
                  <div className="w-48"><Owner voce={voce} /></div>
                  <span className="w-24 text-xs text-gray-600">{voce.scadenza ? formatData(voce.scadenza) : 'senza scadenza'}</span>
                  <div className="w-28"><SelectPilastro valore={selezione.azioni[indice].pillar_id} pillars={pillars} onChange={valore => cambia('azioni', indice, { pillar_id: valore })} etichetta={`Pilastro dell'azione: ${voce.testo}`} /></div>
                </li>
              ))}
            </ul>
          </Sezione>

          <Sezione titolo="Nuove hot issues" quante={anteprima.hot_issues.length} tutte={tuttaSezione('hot_issues')} onTutte={valore => tutte('hot_issues', valore)}>
            <ul className="divide-y divide-warm-border">
              {anteprima.hot_issues.map((voce, indice) => (
                <li key={indice} className={`flex flex-wrap items-center gap-3 px-3 py-2 text-sm ${selezione.hot_issues[indice].inclusa ? '' : 'opacity-50'}`}>
                  <input type="checkbox" checked={selezione.hot_issues[indice].inclusa} onChange={event => cambia('hot_issues', indice, { inclusa: event.target.checked })} aria-label={`Aggiungi hot issue: ${voce.titolo}`} />
                  <span className="min-w-0 flex-1 break-words">{voce.titolo}{voce.duplicato && <span className="ml-2 rounded bg-amber-200 px-1.5 py-0.5 text-xs">già presente</span>}<Avvisi voce={voce} /></span>
                  <div className="w-44"><Owner voce={voce} /></div>
                  <span className="w-24 text-xs text-gray-600">{voce.scadenza ? formatData(voce.scadenza) : 'senza scadenza'}</span>
                  <div className="w-28">
                    <select aria-label={`Tipo della hot issue: ${voce.titolo}`} value={selezione.hot_issues[indice].tipo} onChange={event => cambia('hot_issues', indice, { tipo: event.target.value })} className="w-full rounded-lg border border-warm-border bg-white px-2 py-1 text-sm">
                      <option value="decisione">Da decidere</option>
                      <option value="informativa">Informativa</option>
                    </select>
                  </div>
                  <div className="w-28"><SelectPilastro valore={selezione.hot_issues[indice].pillar_id} pillars={pillars} onChange={valore => cambia('hot_issues', indice, { pillar_id: valore })} etichetta={`Pilastro della hot issue: ${voce.titolo}`} /></div>
                </li>
              ))}
            </ul>
          </Sezione>

          {bloccoMessaggio && <p role="alert" className="text-sm text-amber-800">{bloccoMessaggio}</p>}
          <div className="flex flex-wrap justify-end gap-2 border-t pt-3">
            <button type="button" onClick={annulla} disabled={occupato} className="rounded-lg border px-4 py-2 text-sm disabled:opacity-50">Annulla</button>
            <button type="button" onClick={applica} disabled={occupato || selezionate === 0 || Boolean(bloccoMessaggio)} className="rounded-lg bg-primary px-5 py-2 text-sm text-white hover:bg-primary-light disabled:opacity-50">{occupato ? 'Salvo...' : `Aggiungi alla riunione (${selezionate})`}</button>
          </div>
        </div>
      )}
    </section>
  )
}
