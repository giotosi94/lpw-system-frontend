import { useRef, useState } from 'react'
import { Upload } from 'lucide-react'
import api from '../../services/api'
import { Modal, errorText } from '../pillar/KpiUi'
import HoshinGrid from './HoshinGrid'

const MAX_BYTES = 15 * 1024 * 1024

function etichettaFoglio(info) {
  const righe = `${info.righe} ${info.righe === 1 ? 'riga' : 'righe'}`
  return `${info.nome} — ${righe}${info.nascosto ? ' (foglio nascosto)' : ''}`
}

export default function HoshinImport({ righeAttuali, pillars, onClose, onDone }) {
  const [fase, setFase] = useState('scelta')
  const [file, setFile] = useState(null)
  const [errore, setErrore] = useState('')
  const [analisi, setAnalisi] = useState(null)
  const [selezione, setSelezione] = useState([])
  const [modo, setModo] = useState('aggiungi')
  const [trascina, setTrascina] = useState(false)
  const [occupato, setOccupato] = useState(false)
  const inputRef = useRef(null)

  async function analizza(selected, foglio, includi) {
    setErrore('')
    setFase('analisi')
    try {
      const formData = new FormData()
      formData.append('file', selected)
      if (foglio) formData.append('foglio', foglio)
      if (includi) formData.append('includi_nascoste', 'true')
      const res = await api.post('/pillars/hoshin/import/analyze', formData, { headers: { 'Content-Type': 'multipart/form-data' }, timeout: 120000 })
      setAnalisi(res.data)
      setSelezione(res.data.righe.map(() => true))
      setFase('anteprima')
    } catch (err) {
      setErrore(errorText(err, 'Impossibile leggere il file. Riprova.'))
      setFase(analisi ? 'anteprima' : 'scelta')
    }
  }

  function scegli(selected) {
    if (!selected) return
    if (!/\.(xlsx|xlsm)$/i.test(selected.name)) { setErrore('Formato non supportato: usa un file Excel .xlsx o .xlsm.'); return }
    if (selected.size > MAX_BYTES) { setErrore('Il file supera i 15 MB.'); return }
    setFile(selected)
    setAnalisi(null)
    analizza(selected, null, false)
  }

  async function importa() {
    const scelte = analisi.righe.filter((_, indice) => selezione[indice]).map(item => item.dati)
    if (!scelte.length || occupato) return
    const sostituisci = modo === 'sostituisci' && righeAttuali > 0
    if (sostituisci && !window.confirm(`Verranno eliminate le ${righeAttuali} righe attuali e sostituite con ${scelte.length}. Continuare?`)) return
    setOccupato(true)
    setErrore('')
    try {
      const res = await api.post('/pillars/hoshin/import', {
        modo: sostituisci ? 'sostituisci' : 'aggiungi',
        colonne: analisi.colonne.map(colonna => colonna.label),
        vision_label: analisi.vision_label,
        righe: scelte,
      })
      const { importati, eliminati } = res.data
      onDone(eliminati > 0 ? `Importate ${importati} righe (sostituite ${eliminati}).` : `Importate ${importati} righe.`)
    } catch (err) {
      setErrore(errorText(err, 'Importazione non riuscita. Riprova.'))
      setOccupato(false)
    }
  }

  const fogli = analisi ? analisi.fogli.filter(info => info.hoshin) : []
  const scelte = selezione.filter(Boolean).length
  const nascoste = analisi ? analisi.colonne_nascoste.length + analisi.righe_nascoste : 0
  const configAnteprima = analisi ? { colonne: analisi.colonne.map(colonna => ({ id: colonna.label, label: colonna.label })), vision_label: analisi.vision_label } : null
  const righeGriglia = analisi ? analisi.righe.map((item, indice) => ({ ...item.dati, _id: `r${indice}` })) : []
  const avvisi = analisi ? [...analisi.avvisi, ...analisi.righe.flatMap(item => item.avvisi.map(testo => `Riga Excel ${item.riga_excel} «${item.dati.kpi}»: ${testo}`))] : []
  const descrizioneNascoste = analisi ? [
    analisi.colonne_nascoste.length ? `${analisi.colonne_nascoste.length === 1 ? 'la colonna nascosta' : 'le colonne nascoste'} ${analisi.colonne_nascoste.join(', ')}` : null,
    analisi.righe_nascoste ? `${analisi.righe_nascoste === 1 ? 'la riga nascosta' : `le ${analisi.righe_nascoste} righe nascoste`}` : null,
  ].filter(Boolean).join(' e ') : ''

  const lead = analisi ? {
    header: <input type="checkbox" aria-label="Seleziona o deseleziona tutte" checked={scelte === selezione.length && selezione.length > 0} onChange={event => setSelezione(selezione.map(() => event.target.checked))} />,
    cell: (row, indice) => (
      <span>
        <input type="checkbox" aria-label={`Importa ${row.kpi}`} checked={Boolean(selezione[indice])} onChange={event => setSelezione(selezione.map((valore, posizione) => (posizione === indice ? event.target.checked : valore)))} />
        {analisi.righe[indice].avvisi.length > 0 && <span className="hk-warn" title={analisi.righe[indice].avvisi.join(' · ')} aria-label="Questa riga ha degli avvisi">!</span>}
      </span>
    ),
    isSkipped: (row, indice) => !selezione[indice],
  } : null

  return (
    <Modal title="Importa Hoshin Kanri da Excel" subtitle={file ? file.name : 'Carica il file Hoshin Kanri'} onClose={onClose} wide>
      {fase === 'scelta' && (
        <div className="space-y-4">
          <p className="text-sm text-gray-600">Carica il file Excel dell’Hoshin Kanri. Prima di importare vedi l’anteprima e scegli quali righe tenere. Le colonne e le righe nascoste in Excel non vengono importate, a meno che tu non le chieda.</p>
          <div
            role="button"
            tabIndex={0}
            onClick={() => inputRef.current && inputRef.current.click()}
            onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); inputRef.current && inputRef.current.click() } }}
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
          {fogli.length > 1 && (
            <label className="flex flex-wrap items-center gap-3 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm">
              <span className="font-semibold">Foglio da importare</span>
              <select aria-label="Foglio da importare" value={analisi.foglio} onChange={event => analizza(file, event.target.value, analisi.includi_nascoste)} className="min-w-[18rem] max-w-full flex-1 border rounded-lg px-3 py-2 text-sm bg-white">
                {fogli.map(info => <option key={info.nome} value={info.nome}>{etichettaFoglio(info)}</option>)}
              </select>
            </label>
          )}
          <div className="text-sm"><strong>{analisi.righe.length}</strong> righe trovate nel foglio <strong>«{analisi.foglio}»</strong>, con le colonne {analisi.colonne.map(colonna => colonna.label).join(', ') || 'nessuna'}.</div>
          {(nascoste > 0 || analisi.includi_nascoste) && (
            <label className="flex items-start gap-2 rounded-lg border border-warm-border p-3 text-sm">
              <input type="checkbox" checked={analisi.includi_nascoste} onChange={event => analizza(file, analisi.foglio, event.target.checked)} className="mt-1" />
              <span>
                Includi anche quello che in Excel è nascosto
                <span className="block text-xs text-gray-500">{analisi.includi_nascoste ? 'Colonne e righe nascoste incluse nell’anteprima.' : `Ora sono esclusi ${descrizioneNascoste}.`}</span>
              </span>
            </label>
          )}
          {righeAttuali > 0 && (
            <fieldset className="rounded-lg border border-warm-border p-3 space-y-2 text-sm">
              <legend className="px-1 text-xs font-medium text-gray-600">Come importare ({righeAttuali} righe già presenti)</legend>
              <label className="flex items-start gap-2">
                <input type="radio" name="hk-modo" checked={modo === 'aggiungi'} onChange={() => setModo('aggiungi')} className="mt-1" />
                <span>Aggiungi in fondo alle righe esistenti<span className="block text-xs text-gray-500">Le colonne con lo stesso nome vengono riusate, le altre si aggiungono.</span></span>
              </label>
              <label className="flex items-start gap-2">
                <input type="radio" name="hk-modo" checked={modo === 'sostituisci'} onChange={() => setModo('sostituisci')} className="mt-1" />
                <span>Sostituisci tutto{modo === 'sostituisci' && <span className="block text-xs text-red-700">Le {righeAttuali} righe attuali vengono eliminate e le colonne diventano quelle del file.</span>}</span>
              </label>
            </fieldset>
          )}
          <HoshinGrid righe={righeGriglia} config={configAnteprima} pillars={pillars} ariaLabel="Anteprima delle righe da importare" emptyText="Nessuna riga." lead={lead} />
          {avvisi.length > 0 && (
            <details className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900" open={avvisi.length <= 6}>
              <summary className="cursor-pointer font-medium">{avvisi.length} {avvisi.length === 1 ? 'avviso' : 'avvisi'} da controllare</summary>
              <ul className="mt-2 list-disc pl-5 space-y-1 text-xs">{avvisi.map((testo, indice) => <li key={indice}>{testo}</li>)}</ul>
            </details>
          )}
          {errore && <p role="alert" className="text-sm text-red-700">{errore}</p>}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-4">
            <button type="button" onClick={() => { setAnalisi(null); setFile(null); setErrore(''); setFase('scelta') }} disabled={occupato} className="px-4 py-2 border rounded-lg text-sm disabled:opacity-50">Scegli un altro file</button>
            <div className="flex gap-2">
              <button type="button" onClick={onClose} disabled={occupato} className="px-4 py-2 border rounded-lg text-sm disabled:opacity-50">Annulla</button>
              <button type="button" onClick={importa} disabled={occupato || scelte === 0} className={`px-5 py-2 text-white rounded-lg text-sm disabled:opacity-50 ${modo === 'sostituisci' && righeAttuali > 0 ? 'bg-red-700 hover:bg-red-800' : 'bg-primary hover:bg-primary-light'}`}>
                {occupato ? 'Importo...' : `${modo === 'sostituisci' && righeAttuali > 0 ? 'Sostituisci con' : 'Importa'} ${scelte} ${scelte === 1 ? 'riga' : 'righe'}`}
              </button>
            </div>
          </div>
        </div>
      )}
    </Modal>
  )
}
