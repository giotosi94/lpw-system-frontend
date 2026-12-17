import { useMemo, useRef, useState } from 'react'
import { Upload } from 'lucide-react'
import api from '../../services/api'
import { Modal, PersonChip, errorText } from './MasterplanUi'
import { annoDaNomeFile, costruisciRigaImport, formatData, opzioniPerdita, valorePerdita } from './masterplanUtils'

function MappaGruppo({ titolo, descrizione, gruppi, valore, onChange, opzioni, vuotoLabel }) {
  if (!gruppi.length) return null
  return (
    <fieldset className="rounded-lg border border-warm-border p-3">
      <legend className="px-1 text-sm font-semibold">{titolo}</legend>
      {descrizione && <p className="mb-2 text-xs text-gray-500">{descrizione}</p>}
      <div className="grid grid-cols-1 gap-x-4 gap-y-2 md:grid-cols-2">
        {gruppi.map(gruppo => (
          <label key={gruppo.chiave} className="flex items-center gap-2 text-sm">
            <span className="min-w-0 flex-1 truncate" title={gruppo.testo}>
              <span className="font-medium">{gruppo.testo}</span>
              <span className="ml-1 text-xs text-gray-500">({gruppo.righe})</span>
            </span>
            <span aria-hidden="true" className="text-gray-400">→</span>
            <select
              aria-label={`${titolo}: ${gruppo.testo}`}
              value={valore[gruppo.chiave] || ''}
              onChange={event => onChange(gruppo.chiave, event.target.value)}
              className="w-56 max-w-[55%] rounded-lg border px-2 py-1.5 text-sm"
            >
              <option value="">{vuotoLabel}</option>
              {opzioni.map(opzione => <option key={opzione.value} value={opzione.value}>{opzione.label}</option>)}
            </select>
          </label>
        ))}
      </div>
    </fieldset>
  )
}

export default function MasterplanImport({ pillars, stati, statoIniziale, categorie, perdite, righeAttuali, onClose, onDone }) {
  const [fase, setFase] = useState('scelta')
  const [file, setFile] = useState(null)
  const [errore, setErrore] = useState('')
  const [analisi, setAnalisi] = useState(null)
  const [selezione, setSelezione] = useState([])
  const [mappa, setMappa] = useState({ pillar: {}, stato: {}, perdita: {} })
  const [annoDefault, setAnnoDefault] = useState(String(new Date().getFullYear()))
  const [modo, setModo] = useState('aggiungi')
  const [trascina, setTrascina] = useState(false)
  const [occupato, setOccupato] = useState(false)
  const inputRef = useRef(null)
  const opzioniPillar = useMemo(() => pillars.map(item => ({ value: item._id, label: `${item.sigla} · ${item.label}` })), [pillars])
  const opzioniStato = useMemo(() => stati.map(nome => ({ value: nome, label: nome })), [stati])
  const opzioniPerditeImport = useMemo(() => opzioniPerdita(categorie, perdite), [categorie, perdite])

  async function analizza(selected, foglio) {
    setErrore('')
    setFase('analisi')
    try {
      const formData = new FormData()
      formData.append('file', selected)
      if (foglio) formData.append('foglio', foglio)
      const res = await api.post('/masterplan/import/analyze', formData, { headers: { 'Content-Type': 'multipart/form-data' }, timeout: 180000 })
      const dati = res.data
      const nuova = { pillar: {}, stato: {}, perdita: {} }
      dati.valori.pillar.forEach(gruppo => { nuova.pillar[gruppo.chiave] = gruppo.suggerito || '' })
      dati.valori.stato.forEach(gruppo => { nuova.stato[gruppo.chiave] = gruppo.suggerito || '' })
      dati.valori.perdita.forEach(gruppo => { nuova.perdita[gruppo.chiave] = gruppo.suggerito ? valorePerdita(gruppo.suggerito.categoria, gruppo.suggerito.perdita) : '' })
      setAnalisi(dati)
      setMappa(nuova)
      setSelezione(dati.righe.map(riga => !riga.nascosta && !riga.duplicato))
      setAnnoDefault(String(dati.anno_predefinito || annoDaNomeFile(selected.name) || new Date().getFullYear()))
      setFase('anteprima')
    } catch (err) {
      setErrore(errorText(err, 'Impossibile leggere il file. Riprova.'))
      setFase(analisi ? 'anteprima' : 'scelta')
    }
  }

  function scegli(selected) {
    if (!selected) return
    if (!/\.(xlsx|xlsm)$/i.test(selected.name)) {
      setErrore('Formato non supportato: usa un file Excel .xlsx o .xlsm.')
      return
    }
    setFile(selected)
    setAnalisi(null)
    analizza(selected, null)
  }

  function cambiaMappa(tipo, chiave, valore) {
    setMappa(corrente => ({ ...corrente, [tipo]: { ...corrente[tipo], [chiave]: valore } }))
  }

  const annoValido = /^20\d{2}$/.test(annoDefault)
  const scelte = selezione.filter(Boolean).length

  async function importa() {
    if (occupato || !analisi || !annoValido) return
    const righe = analisi.righe.filter((_, indice) => selezione[indice]).map(item => costruisciRigaImport(item, mappa, annoDefault))
    if (!righe.length) return
    if (modo === 'sostituisci' && righeAttuali > 0 && !window.confirm(`Verranno eliminati i ${righeAttuali} progetti attuali e sostituiti con ${righe.length}. Continuare?`)) return
    setOccupato(true)
    setErrore('')
    try {
      const res = await api.post('/masterplan/import', { modo: righeAttuali > 0 ? modo : 'aggiungi', righe })
      const { importati, eliminati } = res.data
      onDone(eliminati > 0 ? `Importati ${importati} progetti (sostituiti ${eliminati}).` : `Importati ${importati} progetti.`)
    } catch (err) {
      setErrore(errorText(err, 'Importazione non riuscita. Riprova.'))
      setOccupato(false)
    }
  }

  const nomeStato = valore => valore || `Stato iniziale (${statoIniziale})`
  const pillarDi = chiave => {
    const id = mappa.pillar[chiave]
    const trovato = pillars.find(item => item._id === id)
    return trovato ? trovato.sigla : ''
  }
  const avvisi = analisi ? [...analisi.avvisi, ...analisi.righe.flatMap(item => item.avvisi.map(testo => `Riga Excel ${item.riga_excel} «${item.nome}»: ${testo}`))] : []
  const nascoste = analisi ? analisi.righe.filter(item => item.nascosta).length : 0
  const duplicati = analisi ? analisi.righe.filter(item => item.duplicato).length : 0

  return (
    <Modal title="Importa da Excel" subtitle={file ? file.name : 'Carica il Masterplan dei progetti'} onClose={onClose} extraWide>
      {fase === 'scelta' && (
        <div className="space-y-4">
          <p className="text-sm text-gray-600">
            Carica il file Excel del Masterplan. Si legge la tabella con le colonne Linea, Perdita attaccata, Pillar, Nome progetto, Status, Leader, Team members e Note.
            Prima di importare puoi collegare pillar, status e perdite a quelli del sistema e scegliere quali righe tenere.
          </p>
          <div
            role="button"
            tabIndex={0}
            onClick={() => inputRef.current && inputRef.current.click()}
            onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); if (inputRef.current) inputRef.current.click() } }}
            onDragOver={event => { event.preventDefault(); setTrascina(true) }}
            onDragLeave={() => setTrascina(false)}
            onDrop={event => { event.preventDefault(); setTrascina(false); scegli(event.dataTransfer.files && event.dataTransfer.files[0]) }}
            className={`border-2 border-dashed rounded-xl p-10 text-center cursor-pointer transition-colors ${trascina ? 'border-primary bg-amber-50' : 'border-gray-300 hover:border-primary hover:bg-amber-50'}`}
          >
            <Upload className="mx-auto text-gray-400 mb-2" size={40} aria-hidden="true" />
            <p className="font-semibold">Trascina qui il file Excel oppure clicca per sceglierlo</p>
            <p className="text-sm text-gray-500 mt-1">.xlsx o .xlsm, massimo 15 MB</p>
            <input ref={inputRef} type="file" accept=".xlsx,.xlsm" aria-label="File Excel" className="hidden" onChange={event => { scegli(event.target.files && event.target.files[0]); event.target.value = '' }} />
          </div>
          {errore && <p role="alert" className="text-sm text-red-700">{errore}</p>}
        </div>
      )}

      {fase === 'analisi' && <p role="status" className="py-10 text-center text-sm text-gray-500">Lettura del file in corso...</p>}

      {fase === 'anteprima' && analisi && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
            <span><strong>{analisi.righe.length}</strong> progetti trovati nel foglio <strong>«{analisi.foglio}»</strong></span>
            {analisi.fogli.length > 1 && (
              <label className="inline-flex items-center gap-2">
                <span className="text-xs text-gray-600">Foglio</span>
                <select aria-label="Foglio da importare" value={analisi.foglio} onChange={event => analizza(file, event.target.value)} className="border rounded-lg px-2 py-1 text-sm">
                  {analisi.fogli.map(info => <option key={info.nome} value={info.nome}>{info.nome}{info.visibile ? '' : ' (nascosto)'} — {info.righe} righe</option>)}
                </select>
              </label>
            )}
            <label className="inline-flex items-center gap-2">
              <span className="text-xs text-gray-600">Anno di apertura se manca nel file</span>
              <input aria-label="Anno di apertura predefinito" inputMode="numeric" maxLength={4} value={annoDefault} onChange={event => setAnnoDefault(event.target.value.replace(/\D/g, ''))} className={`w-20 border rounded-lg px-2 py-1 text-sm ${annoValido ? '' : 'border-red-400'}`} />
            </label>
          </div>

          {(nascoste > 0 || duplicati > 0) && (
            <p className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900">
              {nascoste > 0 && <span>{nascoste} {nascoste === 1 ? 'riga è nascosta' : 'righe sono nascoste'} nel foglio (filtro attivo in Excel): {nascoste === 1 ? 'è deselezionata' : 'sono deselezionate'}. </span>}
              {duplicati > 0 && <span>{duplicati} {duplicati === 1 ? 'progetto esiste già' : 'progetti esistono già'} nel Masterplan (stesso nome): {duplicati === 1 ? 'è deselezionato' : 'sono deselezionati'}.</span>}
            </p>
          )}

          <MappaGruppo titolo="Pillar" descrizione="Collega il pillar scritto nel file a uno del sistema." gruppi={analisi.valori.pillar} valore={mappa.pillar} onChange={(chiave, valore) => cambiaMappa('pillar', chiave, valore)} opzioni={opzioniPillar} vuotoLabel="Nessun pillar" />
          <MappaGruppo titolo="Status" descrizione="Collega lo status del file agli stati configurati nei Settings (Action Plan)." gruppi={analisi.valori.stato} valore={mappa.stato} onChange={(chiave, valore) => cambiaMappa('stato', chiave, valore)} opzioni={opzioniStato} vuotoLabel={`Stato iniziale (${statoIniziale})`} />
          <MappaGruppo titolo="Perdita attaccata" descrizione="Collega le perdite alle categorie e perdite dei Settings. Quelle non collegate vengono scritte nelle note del progetto." gruppi={analisi.valori.perdita} valore={mappa.perdita} onChange={(chiave, valore) => cambiaMappa('perdita', chiave, valore)} opzioni={opzioniPerditeImport} vuotoLabel="Non collegare (scrivi nelle note)" />

          {analisi.persone_non_trovate.length > 0 && (
            <p className="rounded-lg border border-warm-border bg-background/40 px-3 py-2 text-xs text-gray-700">
              <strong>Persone non trovate tra gli utenti:</strong> {analisi.persone_non_trovate.map(persona => `${persona.testo} (${persona.righe})`).join(', ')}. I nomi non riconosciuti o ambigui vengono scritti nelle note: puoi sceglierli dopo dalla modifica del progetto.
            </p>
          )}

          {righeAttuali > 0 && (
            <fieldset className="rounded-lg border border-warm-border p-3 space-y-2 text-sm">
              <legend className="px-1 text-xs font-medium text-gray-600">Come importare ({righeAttuali} progetti già presenti)</legend>
              <label className="flex items-start gap-2">
                <input type="radio" name="modo-import-mp" checked={modo === 'aggiungi'} onChange={() => setModo('aggiungi')} className="mt-1" />
                <span>Aggiungi in fondo ai progetti esistenti</span>
              </label>
              <label className="flex items-start gap-2">
                <input type="radio" name="modo-import-mp" checked={modo === 'sostituisci'} onChange={() => setModo('sostituisci')} className="mt-1" />
                <span>Sostituisci tutti i progetti esistenti{modo === 'sostituisci' && <span className="block text-xs text-red-700">Gli attuali {righeAttuali} progetti vengono eliminati.</span>}</span>
              </label>
            </fieldset>
          )}

          <div className="max-h-80 overflow-auto rounded-lg border border-warm-border">
            <table className="w-full text-sm" aria-label="Anteprima dei progetti da importare">
              <thead className="sticky top-0 bg-gray-50 text-left text-xs text-gray-600">
                <tr>
                  <th className="px-3 py-2">
                    <input type="checkbox" aria-label="Seleziona o deseleziona tutti" checked={scelte === selezione.length && selezione.length > 0} onChange={event => setSelezione(selezione.map(() => event.target.checked))} />
                  </th>
                  <th className="px-3 py-2">Riga</th>
                  <th className="px-3 py-2">Nome progetto</th>
                  <th className="px-3 py-2">Pillar</th>
                  <th className="px-3 py-2">Status</th>
                  <th className="px-3 py-2">Leader</th>
                  <th className="px-3 py-2">Team</th>
                  <th className="px-3 py-2">Apertura</th>
                  <th className="px-3 py-2"><span className="sr-only">Note</span></th>
                </tr>
              </thead>
              <tbody>
                {analisi.righe.map((item, indice) => (
                  <tr key={item.riga_excel} className={`border-t border-warm-border align-top ${selezione[indice] ? '' : 'opacity-50'}`}>
                    <td className="px-3 py-2">
                      <input type="checkbox" aria-label={`Importa ${item.nome}`} checked={Boolean(selezione[indice])} onChange={event => setSelezione(selezione.map((valore, posizione) => (posizione === indice ? event.target.checked : valore)))} />
                    </td>
                    <td className="px-3 py-2 text-xs text-gray-500">{item.riga_excel}</td>
                    <td className="px-3 py-2 font-medium">{item.nome}</td>
                    <td className="px-3 py-2">{pillarDi(item.pillar_chiave) || <span className="text-gray-400" title={item.pillar_testo ? `«${item.pillar_testo}» non collegato` : undefined}>—</span>}</td>
                    <td className="px-3 py-2 whitespace-nowrap">{nomeStato(mappa.stato[item.stato_chiave])}</td>
                    <td className="px-3 py-2">{item.leader ? <PersonChip name={item.leader.name} size={20} /> : <span className="text-gray-400">—</span>}</td>
                    <td className="px-3 py-2 text-xs">{item.team.length ? item.team.map(membro => membro.name).join(', ') : <span className="text-gray-400">—</span>}</td>
                    <td className="px-3 py-2 whitespace-nowrap">{formatData(item.apertura) || `anno ${annoDefault}`}</td>
                    <td className="px-3 py-2 text-xs">
                      {item.nascosta && <span className="mr-1 rounded bg-gray-200 px-1.5 py-0.5">nascosta</span>}
                      {item.duplicato && <span className="mr-1 rounded bg-amber-200 px-1.5 py-0.5">già presente</span>}
                      {item.collegamento && <span className="mr-1 rounded bg-blue-100 px-1.5 py-0.5" title={item.collegamento.titolo}>{item.collegamento.numero}</span>}
                      {item.avvisi.length > 0 && <span className="font-bold text-amber-700 cursor-help" title={item.avvisi.join(' · ')} aria-label="Questa riga ha degli avvisi">!</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {avvisi.length > 0 && (
            <details className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900" open={avvisi.length <= 4}>
              <summary className="cursor-pointer font-medium">{avvisi.length} {avvisi.length === 1 ? 'avviso' : 'avvisi'} da controllare</summary>
              <ul className="mt-2 list-disc pl-5 space-y-1 text-xs">
                {avvisi.map((testo, indice) => <li key={indice}>{testo}</li>)}
              </ul>
            </details>
          )}

          {errore && <p role="alert" className="text-sm text-red-700">{errore}</p>}

          <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-4">
            <button type="button" onClick={() => { setAnalisi(null); setFile(null); setErrore(''); setFase('scelta') }} disabled={occupato} className="px-4 py-2 border rounded-lg text-sm disabled:opacity-50">Scegli un altro file</button>
            <div className="flex gap-2">
              <button type="button" onClick={onClose} disabled={occupato} className="px-4 py-2 border rounded-lg text-sm disabled:opacity-50">Annulla</button>
              <button type="button" onClick={importa} disabled={occupato || scelte === 0 || !annoValido} className={`px-5 py-2 text-white rounded-lg text-sm disabled:opacity-50 ${modo === 'sostituisci' && righeAttuali > 0 ? 'bg-red-700 hover:bg-red-800' : 'bg-primary hover:bg-primary-light'}`}>
                {occupato ? 'Importo...' : `${modo === 'sostituisci' && righeAttuali > 0 ? 'Sostituisci con' : 'Importa'} ${scelte} ${scelte === 1 ? 'progetto' : 'progetti'}`}
              </button>
            </div>
          </div>
        </div>
      )}
    </Modal>
  )
}
