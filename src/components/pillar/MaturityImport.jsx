import { useRef, useState } from 'react'
import { Upload } from 'lucide-react'
import api from '../../services/api'
import { Modal, errorText } from './KpiUi'
import { annoDaNomeFile, annoValido, formatPct } from './maturityUtils'

const MAX_BYTES = 15 * 1024 * 1024

export default function MaturityImport({ pillar, anniEsistenti, onClose, onDone }) {
  const [fase, setFase] = useState('scelta')
  const [file, setFile] = useState(null)
  const [analisi, setAnalisi] = useState(null)
  const [anno, setAnno] = useState('')
  const [errore, setErrore] = useState('')
  const [trascina, setTrascina] = useState(false)
  const [occupato, setOccupato] = useState(false)
  const inputRef = useRef(null)

  async function analizza(selezionato, foglio) {
    setErrore('')
    setFase('analisi')
    try {
      const formData = new FormData()
      formData.append('file', selezionato)
      if (foglio) formData.append('foglio', foglio)
      const res = await api.post(`/pillars/${pillar._id}/maturity/import/analyze`, formData, { headers: { 'Content-Type': 'multipart/form-data' }, timeout: 120000 })
      setAnalisi(res.data)
      if (!annoValido(anno)) {
        const suggerito = res.data.anno_suggerito || annoDaNomeFile(selezionato.name) || new Date().getFullYear()
        setAnno(String(suggerito))
      }
      setFase('anteprima')
    } catch (err) {
      setErrore(errorText(err, 'Impossibile leggere il file. Riprova.'))
      setFase(analisi ? 'anteprima' : 'scelta')
    }
  }

  function scegli(selezionato) {
    if (!selezionato) return
    if (!/\.(xlsx|xlsm)$/i.test(selezionato.name)) { setErrore('Formato non supportato: usa un file Excel .xlsx o .xlsm.'); return }
    if (selezionato.size > MAX_BYTES) { setErrore('Il file supera i 15 MB.'); return }
    setFile(selezionato)
    setAnalisi(null)
    analizza(selezionato, null)
  }

  async function importa() {
    if (occupato || !annoValido(anno)) return
    const sostituisce = anniEsistenti.includes(Number(anno))
    if (sostituisce && !window.confirm(`La griglia ${anno} esiste già e verrà sostituita, valutazioni comprese. Continuare?`)) return
    setOccupato(true)
    setErrore('')
    try {
      await api.post(`/pillars/${pillar._id}/maturity/${Number(anno)}/import`, analisi)
      onDone(Number(anno), sostituisce)
    } catch (err) {
      setErrore(errorText(err, 'Importazione non riuscita. Riprova.'))
      setOccupato(false)
    }
  }

  const annoOk = annoValido(anno)
  const sostituisce = annoOk && anniEsistenti.includes(Number(anno))

  return (
    <Modal title="Importa Maturity Grid da Excel" subtitle={file ? file.name : `Pilastro ${pillar.sigla}`} onClose={onClose}>
      {fase === 'scelta' && (
        <div className="space-y-4">
          <p className="text-sm text-gray-600">Carica il file Excel della Maturity Grid del pilastro. Criteri, livelli, pesi, obiettivo e valutazioni vengono letti dal file. Prima di importare vedi un riepilogo.</p>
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
          <div className="flex flex-wrap items-end gap-4">
            <div>
              <label htmlFor="mg-anno" className="block text-xs font-bold text-gray-600 uppercase mb-1">Anno della griglia</label>
              <input id="mg-anno" type="number" min="2000" max="2100" value={anno} onChange={event => setAnno(event.target.value)} className="w-28 border rounded-lg px-3 py-2 text-sm bg-white" />
            </div>
            {analisi.fogli.length > 1 && (
              <div>
                <label htmlFor="mg-foglio" className="block text-xs font-bold text-gray-600 uppercase mb-1">Foglio</label>
                <select id="mg-foglio" value={analisi.foglio} onChange={event => analizza(file, event.target.value)} className="border rounded-lg px-3 py-2 text-sm bg-white">
                  {analisi.fogli.map(nome => <option key={nome} value={nome}>{nome}</option>)}
                </select>
              </div>
            )}
          </div>
          {!annoOk && <p role="alert" className="text-sm text-red-700">Indica un anno tra 2000 e 2100.</p>}
          {sostituisce && <p className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">La griglia {anno} esiste già: verrà sostituita, valutazioni comprese.</p>}
          <div className="text-sm"><strong>{analisi.titolo}</strong> · {analisi.criteri.length} criteri · foglio «{analisi.foglio}»</div>
          <div className="overflow-x-auto rounded-lg border">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 text-xs uppercase text-gray-500">
                <tr><th className="px-3 py-2 text-left">Gruppo</th><th className="px-3 py-2 text-right">Peso</th><th className="px-3 py-2 text-right">Criteri</th></tr>
              </thead>
              <tbody className="divide-y">
                {analisi.sezioni.map(sezione => (
                  <tr key={sezione.id}>
                    <td className="px-3 py-1.5">{sezione.label}{sezione.id === 'implementazione' ? ` (${analisi.assi.filter(asse => asse.sezione === 'implementazione').length} Step)` : ''}</td>
                    <td className="px-3 py-1.5 text-right tabular-nums">{Math.round(sezione.peso * 100)}%</td>
                    <td className="px-3 py-1.5 text-right tabular-nums">{analisi.criteri.filter(criterio => criterio.sezione === sezione.id).length}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {analisi.verifica.length > 0 && (
            <ul aria-label="Verifica dei punteggi" className="space-y-1 text-sm">
              {analisi.verifica.map(voce => (
                <li key={voce.riga} className={voce.ok ? 'text-green-800' : 'text-amber-800'}>
                  {voce.ok ? '✓' : '!'} {voce.riga}: {formatPct(voce.calcolato)} {voce.ok ? '(coincide con il file)' : `(nel file ${formatPct(voce.file)})`}
                </li>
              ))}
            </ul>
          )}
          {analisi.avvisi.length > 0 && (
            <details className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900" open={analisi.avvisi.length <= 3}>
              <summary className="cursor-pointer font-medium">{analisi.avvisi.length} {analisi.avvisi.length === 1 ? 'avviso' : 'avvisi'} da controllare</summary>
              <ul className="mt-2 list-disc pl-5 space-y-1 text-xs">{analisi.avvisi.map((testo, indice) => <li key={indice}>{testo}</li>)}</ul>
            </details>
          )}
          {errore && <p role="alert" className="text-sm text-red-700">{errore}</p>}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-4">
            <button type="button" onClick={() => { setAnalisi(null); setFile(null); setErrore(''); setFase('scelta') }} disabled={occupato} className="px-4 py-2 border rounded-lg text-sm disabled:opacity-50">Scegli un altro file</button>
            <div className="flex gap-2">
              <button type="button" onClick={onClose} disabled={occupato} className="px-4 py-2 border rounded-lg text-sm disabled:opacity-50">Annulla</button>
              <button type="button" onClick={importa} disabled={occupato || !annoOk} className="px-5 py-2 bg-primary text-white rounded-lg text-sm hover:bg-primary-light disabled:opacity-50">
                {occupato ? 'Importo...' : `Importa nel ${annoOk ? anno : '…'}`}
              </button>
            </div>
          </div>
        </div>
      )}
    </Modal>
  )
}
