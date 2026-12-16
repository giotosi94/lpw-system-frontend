import { useRef, useState } from 'react'
import { Download, Upload } from 'lucide-react'
import api from '../../services/api'
import { KpiGrid, Modal, errorText } from './KpiUi'
import { MESI } from './pillarKpiUtils'

const CHIAVI_CONFIG = ['anno_corrente', 'mese_ytd', 'anni_storici', 'vision_anno']

function configDescrizione(config) {
  const mese = MESI[Math.min(11, Math.max(0, Number(config.mese_ytd) - 1))] || '?'
  return `anno ${config.anno_corrente}, YTD ${mese}, ${config.anni_storici} anni storici, Vision ${config.vision_anno}`
}

function etichettaFoglio(info) {
  const mese = info.mese ? MESI[Math.min(11, Math.max(0, Number(info.mese) - 1))] : null
  const dettagli = [info.anno ? String(info.anno) : null, mese, `${info.righe} ${info.righe === 1 ? 'riga' : 'righe'}`].filter(Boolean)
  return `${info.nome} — ${dettagli.join(' · ')}`
}

function nomeFileSicuro(sigla) {
  return String(sigla || '').replace(/[^A-Za-z0-9_-]/g, '') || 'pilastro'
}

export default function PillarKpiImport({ pillarId, pillar, config, righeAttuali, onClose, onDone }) {
  const [fase, setFase] = useState('scelta')
  const [file, setFile] = useState(null)
  const [errore, setErrore] = useState('')
  const [analisi, setAnalisi] = useState(null)
  const [selezione, setSelezione] = useState([])
  const [modo, setModo] = useState('aggiungi')
  const [aggiornaConfig, setAggiornaConfig] = useState(true)
  const [includiNascoste, setIncludiNascoste] = useState(false)
  const [trascina, setTrascina] = useState(false)
  const [occupato, setOccupato] = useState(false)
  const inputRef = useRef(null)

  async function analizza(selected, foglio, includi = false) {
    setErrore('')
    setFase('analisi')
    try {
      const formData = new FormData()
      formData.append('file', selected)
      if (foglio) formData.append('foglio', foglio)
      if (includi) formData.append('includi_nascoste', 'true')
      const res = await api.post(`/pillars/${pillarId}/kpi-table/import/analyze`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        timeout: 120000,
      })
      const rilevata = res.data.config_rilevata || {}
      const diversa = CHIAVI_CONFIG.some(key => rilevata[key] !== null && rilevata[key] !== undefined && rilevata[key] !== config[key])
      setAnalisi(res.data)
      setSelezione(res.data.righe.map(() => true))
      setAggiornaConfig(diversa)
      setIncludiNascoste(includi)
      setFase('anteprima')
    } catch (err) {
      setErrore(errorText(err, 'Impossibile leggere il file. Riprova.'))
      setFase(analisi ? 'anteprima' : 'scelta')
    }
  }

  function scegli(selected) {
    if (!selected) return
    if (!/\.(xlsx|xlsm)$/i.test(selected.name)) {
      setErrore('Formato non supportato: usa un file Excel .xlsx.')
      return
    }
    setFile(selected)
    setAnalisi(null)
    setIncludiNascoste(false)
    analizza(selected, null, false)
  }

  async function scaricaExcel() {
    setOccupato(true)
    setErrore('')
    try {
      const res = await api.get(`/pillars/${pillarId}/kpi-table/excel`, { responseType: 'blob' })
      const url = URL.createObjectURL(res.data)
      const link = document.createElement('a')
      link.href = url
      link.download = `KPI_${nomeFileSicuro(pillar.sigla)}.xlsx`
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch (err) {
      setErrore('Download non riuscito. Riprova.')
    } finally {
      setOccupato(false)
    }
  }

  function configFinale() {
    const rilevata = analisi ? analisi.config_rilevata : {}
    const result = {}
    CHIAVI_CONFIG.forEach(key => {
      result[key] = rilevata[key] !== null && rilevata[key] !== undefined ? rilevata[key] : config[key]
    })
    return result
  }

  async function importa() {
    const scelte = analisi.righe.filter((_, index) => selezione[index]).map(item => item.dati)
    if (!scelte.length || occupato) return
    if (modo === 'sostituisci' && !window.confirm(`Verranno eliminati i ${righeAttuali} indicatori attuali e sostituiti con ${scelte.length}. Continuare?`)) return
    setOccupato(true)
    setErrore('')
    try {
      const body = { modo: righeAttuali > 0 ? modo : 'aggiungi', righe: scelte }
      if (aggiornaConfig) body.config = configFinale()
      const res = await api.post(`/pillars/${pillarId}/kpi-table/import`, body)
      const { importati, eliminati } = res.data
      onDone(eliminati > 0 ? `Importati ${importati} indicatori (sostituiti ${eliminati}).` : `Importati ${importati} indicatori.`)
    } catch (err) {
      setErrore(errorText(err, 'Importazione non riuscita. Riprova.'))
      setOccupato(false)
    }
  }

  const fogli = analisi
    ? (analisi.fogli_info && analisi.fogli_info.length ? analisi.fogli_info : analisi.fogli.map(nome => ({ nome, kpi: true, anno: null, mese: null, righe: 0 })))
    : []
  const fogliKpi = fogli.filter(info => info.kpi)
  const fogliAltri = fogli.filter(info => !info.kpi)
  const rilevata = analisi ? analisi.config_rilevata : {}
  const configAnteprima = analisi ? configFinale() : config
  const diversa = analisi ? CHIAVI_CONFIG.some(key => configAnteprima[key] !== config[key]) : false
  const scelte = selezione.filter(Boolean).length
  const righeGriglia = analisi ? analisi.righe.map((item, index) => ({ ...item.dati, _id: `r${index}` })) : []
  const avvisi = analisi
    ? [
      ...analisi.avvisi,
      ...analisi.righe.flatMap(item => item.avvisi.map(testo => `Riga Excel ${item.riga_excel} «${item.dati.nome}»: ${testo}`)),
    ]
    : []

  const lead = analisi ? {
    header: (
      <input
        type="checkbox"
        aria-label="Seleziona o deseleziona tutti"
        checked={scelte === selezione.length && selezione.length > 0}
        onChange={event => setSelezione(selezione.map(() => event.target.checked))}
      />
    ),
    cell: (row, index) => (
      <span>
        <input
          type="checkbox"
          aria-label={`Importa ${row.nome}`}
          checked={Boolean(selezione[index])}
          onChange={event => setSelezione(selezione.map((value, position) => (position === index ? event.target.checked : value)))}
        />
        {analisi.righe[index].avvisi.length > 0 && <span className="pkt-warn" title={analisi.righe[index].avvisi.join(' · ')} aria-label="Questa riga ha degli avvisi">!</span>}
      </span>
    ),
    isSkipped: (row, index) => !selezione[index],
  } : null

  return (
    <Modal title="Importa da Excel" subtitle={file ? file.name : 'Carica la tabella dei KPI/KAI'} onClose={onClose} wide>
      {fase === 'scelta' && (
        <div className="space-y-4">
          <p className="text-sm text-gray-600">
            Carica un file Excel con la tabella dei KPI/KAI. Prima di importare vedi un’anteprima e scegli quali righe tenere.
            Si leggono le intestazioni (anni, mese dell’YTD, TGT, Vision), le categorie P/Q/C/D/S/M, i KAI, i rimandi e le frecce Better IF.
          </p>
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
            <p className="text-sm text-gray-500 mt-1">.xlsx, massimo 15 MB</p>
            <input ref={inputRef} type="file" accept=".xlsx,.xlsm" aria-label="File Excel" className="hidden" onChange={event => { scegli(event.target.files && event.target.files[0]); event.target.value = '' }} />
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button type="button" onClick={scaricaExcel} disabled={occupato} className="inline-flex items-center gap-2 rounded-lg border border-warm-border bg-white px-3 py-2 text-sm text-gray-700 hover:bg-gray-50 disabled:opacity-50">
              <Download size={15} /> {righeAttuali > 0 ? 'Scarica Excel con i dati attuali' : 'Scarica modello Excel'}
            </button>
            <span className="text-xs text-gray-500">
              {righeAttuali > 0 ? 'Puoi modificarlo in Excel e ricaricarlo con “Sostituisci”.' : 'Compilalo e ricaricalo qui. Nel file trovi un foglio con le istruzioni e uno con un esempio.'}
            </span>
          </div>
          {errore && <p role="alert" className="text-sm text-red-700">{errore}</p>}
        </div>
      )}

      {fase === 'analisi' && <p role="status" className="py-10 text-center text-sm text-gray-500">Lettura del file in corso...</p>}

      {fase === 'anteprima' && analisi && (
        <div className="space-y-4">
          {fogli.length > 1 && (
            <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 space-y-2">
              <label className="flex flex-wrap items-center gap-3 text-sm">
                <span className="font-semibold">Foglio da importare</span>
                <select
                  aria-label="Foglio da importare"
                  value={analisi.foglio}
                  onChange={event => analizza(file, event.target.value, includiNascoste)}
                  className="min-w-[18rem] max-w-full flex-1 border rounded-lg px-3 py-2 text-sm bg-white"
                >
                  {fogliKpi.length > 0 && (
                    <optgroup label="Fogli KPI">
                      {fogliKpi.map(info => <option key={info.nome} value={info.nome}>{etichettaFoglio(info)}</option>)}
                    </optgroup>
                  )}
                  {fogliAltri.length > 0 && (
                    <optgroup label="Altri fogli (non sembrano tabelle KPI)">
                      {fogliAltri.map(info => <option key={info.nome} value={info.nome}>{etichettaFoglio(info)}</option>)}
                    </optgroup>
                  )}
                </select>
              </label>
              <p className="text-xs text-gray-700">
                Il file ha {fogli.length} fogli con una tabella.
                {analisi.foglio === fogli[0].nome ? ' Ho scelto il più recente: cambia foglio se ti serve un altro anno.' : ' Hai scelto un foglio diverso da quello proposto.'}
              </p>
            </div>
          )}
          <div className="text-sm">
            <strong>{analisi.righe.length}</strong> indicatori trovati nel foglio <strong>«{analisi.foglio}»</strong>
          </div>
          {analisi.nascoste > 0 && (
            <label className="flex items-start gap-2 rounded-lg border border-warm-border p-3 text-sm">
              <input type="checkbox" checked={includiNascoste} onChange={event => analizza(file, analisi.foglio, event.target.checked)} className="mt-1" />
              <span>
                Includi {analisi.nascoste === 1 ? 'la riga nascosta' : `le ${analisi.nascoste} righe nascoste`} del foglio
                <span className="block text-xs text-gray-500">In Excel {analisi.nascoste === 1 ? 'è nascosta' : 'sono nascoste'}: se sono KPI veri, spunta per importarle. Compariranno nell’anteprima con un avviso.</span>
              </span>
            </label>
          )}

          <div className="rounded-lg border border-warm-border bg-background/40 p-3 space-y-2 text-sm">
            <div><span className="text-gray-500">Nel file:</span> {configDescrizione(configFinale())}{CHIAVI_CONFIG.some(key => rilevata[key] === null || rilevata[key] === undefined) && <span className="text-xs text-gray-500"> (dove il file non lo dice, uso le impostazioni attuali)</span>}</div>
            {diversa ? (
              <>
                <div><span className="text-gray-500">Impostazioni attuali:</span> {configDescrizione(config)}</div>
                <label className="flex items-start gap-2">
                  <input type="checkbox" checked={aggiornaConfig} onChange={event => setAggiornaConfig(event.target.checked)} className="mt-1" />
                  <span>Aggiorna le impostazioni della tabella con quelle del file <span className="text-xs text-gray-500">(se non lo spunti, i valori di anni che non compaiono nelle colonne restano salvati ma nascosti)</span></span>
                </label>
              </>
            ) : <div className="text-xs text-gray-500">Le impostazioni coincidono con quelle attuali.</div>}
          </div>

          {righeAttuali > 0 && (
            <fieldset className="rounded-lg border border-warm-border p-3 space-y-2 text-sm">
              <legend className="px-1 text-xs font-medium text-gray-600">Come importare ({righeAttuali} indicatori già presenti)</legend>
              <label className="flex items-start gap-2">
                <input type="radio" name="modo-import" checked={modo === 'aggiungi'} onChange={() => setModo('aggiungi')} className="mt-1" />
                <span>Aggiungi in fondo agli indicatori esistenti</span>
              </label>
              <label className="flex items-start gap-2">
                <input type="radio" name="modo-import" checked={modo === 'sostituisci'} onChange={() => setModo('sostituisci')} className="mt-1" />
                <span>Sostituisci tutti gli indicatori esistenti{modo === 'sostituisci' && <span className="block text-xs text-red-700">Gli attuali {righeAttuali} indicatori vengono eliminati. Se vuoi tenerne una copia, scarica prima l’Excel con i dati attuali.</span>}</span>
              </label>
            </fieldset>
          )}

          <KpiGrid
            righe={righeGriglia}
            config={configAnteprima}
            title={`${String(pillar.label || pillar.sigla || '').toUpperCase()} KPIs / KAIs — ANTEPRIMA`}
            ariaLabel="Anteprima degli indicatori da importare"
            emptyText="Nessun indicatore."
            lead={lead}
          />

          {avvisi.length > 0 && (
            <details className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900" open={avvisi.length <= 6}>
              <summary className="cursor-pointer font-medium">{avvisi.length} {avvisi.length === 1 ? 'avviso' : 'avvisi'} da controllare</summary>
              <ul className="mt-2 list-disc pl-5 space-y-1 text-xs">
                {avvisi.map((testo, index) => <li key={index}>{testo}</li>)}
              </ul>
            </details>
          )}

          {errore && <p role="alert" className="text-sm text-red-700">{errore}</p>}

          <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-4">
            <button type="button" onClick={() => { setAnalisi(null); setFile(null); setErrore(''); setFase('scelta') }} disabled={occupato} className="px-4 py-2 border rounded-lg text-sm disabled:opacity-50">Scegli un altro file</button>
            <div className="flex gap-2">
              <button type="button" onClick={onClose} disabled={occupato} className="px-4 py-2 border rounded-lg text-sm disabled:opacity-50">Annulla</button>
              <button type="button" onClick={importa} disabled={occupato || scelte === 0} className={`px-5 py-2 text-white rounded-lg text-sm disabled:opacity-50 ${modo === 'sostituisci' && righeAttuali > 0 ? 'bg-red-700 hover:bg-red-800' : 'bg-primary hover:bg-primary-light'}`}>
                {occupato ? 'Importo...' : `${modo === 'sostituisci' && righeAttuali > 0 ? 'Sostituisci con' : 'Importa'} ${scelte} ${scelte === 1 ? 'indicatore' : 'indicatori'}`}
              </button>
            </div>
          </div>
        </div>
      )}
    </Modal>
  )
}
