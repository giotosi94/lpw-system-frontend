import { useEffect, useMemo, useRef, useState } from 'react'
import { AlertTriangle, CheckCircle2, FileText, Trash2, Upload, X } from 'lucide-react'
import api from '../../services/api'
import { useConfigurations } from '../../hooks/useConfigurations'
import UserPicker from '../UserPicker'
import { useAuth } from '../../context/AuthContext'

const formatMb = bytes => `${((bytes || 0) / 1024 / 1024).toFixed(2)} MB`

export default function SopImportModal({ onClose, onImported, initial = {} }) {
  const [files, setFiles] = useState([])
  const [items, setItems] = useState([])
  const [analyzing, setAnalyzing] = useState(false)
  const [importing, setImporting] = useState(false)
  const [dragOver, setDragOver] = useState(false)
  const [selectedIndex, setSelectedIndex] = useState(0)
  const [reparti, setReparti] = useState([])
  const fileRef = useRef(null)
  const { items: categorie } = useConfigurations('categorie_documento')
  const { user } = useAuth()

  const selected = items[selectedIndex]
  const successCount = useMemo(() => items.filter(item => !item.error).length, [items])
  const importable = useMemo(
    () => items.filter(item => !item.error && !item.imported && item.numero && item.titolo),
    [items],
  )

  useEffect(() => {
    api.get('/reparti/')
      .then(res => setReparti((res.data || []).filter(reparto => reparto.attivo !== false)))
      .catch(() => setReparti([]))
  }, [])

  const lineeDi = repartoNome => (reparti.find(reparto => reparto.nome === repartoNome)?.linee || []).filter(linea => linea.attivo !== false)

  const macchineDi = (repartoNome, lineaNome) => {
    const linea = lineeDi(repartoNome).find(item => item.nome === lineaNome)
    const tutte = [
      ...(linea?.macchine || []),
      ...(linea?.aree || []).filter(area => area.attivo !== false).flatMap(area => area.macchine || []),
    ].filter(macchina => macchina.attivo !== false)
    return [...new Set(tutte.map(macchina => macchina.nome))]
  }

  const addFiles = fileList => {
    const accepted = Array.from(fileList || []).filter(file => /\.(pptx?|pdf)$/i.test(file.name))
    if (!accepted.length) return
    setFiles(current => {
      const merged = [...current]
      accepted.forEach(file => {
        if (!merged.some(existing => existing.name === file.name && existing.size === file.size)) merged.push(file)
      })
      return merged.slice(0, 10)
    })
    setItems([])
    setSelectedIndex(0)
  }

  const handleDrop = event => {
    event.preventDefault()
    setDragOver(false)
    addFiles(event.dataTransfer.files)
  }

  const removeFile = index => {
    setFiles(current => current.filter((_, position) => position !== index))
    setItems([])
  }

  const analyze = async () => {
    if (!files.length) return
    setAnalyzing(true)
    try {
      const formData = new FormData()
      files.forEach(file => formData.append('files', file))
      const response = await api.post('/documenti/sop/analyze', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        timeout: 300000,
      })
      const analyzed = (response.data.items || []).map(item => (
        item.error
          ? item
          : { ...item, reparto: initial.reparto || '', linea: initial.linea || '', macchina: initial.macchina || '', autore_id: user?.id || '', autore_nome: user?.full_name || user?.username || '' }
      ))
      setItems(analyzed)
      setSelectedIndex(0)
    } catch (error) {
      alert('Errore analisi: ' + (error.response?.data?.detail || error.message))
    } finally {
      setAnalyzing(false)
    }
  }

  const updateSelected = (changes) => {
    setItems(current => current.map((item, index) => index === selectedIndex ? { ...item, ...changes } : item))
  }

  const setCategoria = value => {
    setItems(current => current.map((item, index) => {
      if (index === selectedIndex) return { ...item, categoria: value }
      if (!item.categoria && !item.imported && !item.error) return { ...item, categoria: value }
      return item
    }))
  }

  const applyLocationToAll = () => {
    if (!selected) return
    setItems(current => current.map(item => (
      item.imported || item.error
        ? item
        : { ...item, reparto: selected.reparto || '', linea: selected.linea || '', macchina: selected.macchina || '', autore_id: selected.autore_id || '', autore_nome: selected.autore_nome || '' }
    )))
  }

  const importAll = async () => {
    if (!importable.length) {
      alert('Nessuna SOP importabile. Controlla numero e titolo.')
      return
    }
    const missing = importable.findIndex(item => !item.categoria)
    if (missing >= 0) {
      setSelectedIndex(items.indexOf(importable[missing]))
      alert('Seleziona la categoria per tutte le SOP da importare.')
      return
    }
    const names = new Set(importable.map(item => item.filename))
    const filesToSend = files.filter(file => names.has(file.name))
    if (!filesToSend.length) {
      alert('File non disponibili. Ripeti la selezione.')
      return
    }
    const meta = importable.map(item => ({
      filename: item.filename,
      numero: item.numero,
      numero_originale: item.numero_originale,
      titolo: item.titolo,
      categoria: item.categoria,
      reparto: item.reparto,
      linea: item.linea,
      macchina: item.macchina,
      autore_id: item.autore_id || '',
      autore_nome: item.autore_nome || '',
    }))
    setImporting(true)
    try {
      const formData = new FormData()
      filesToSend.forEach(file => formData.append('files', file))
      formData.append('items', JSON.stringify(meta))
      const response = await api.post('/documenti/sop/import', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        timeout: 900000,
      })
      const created = response.data.created || []
      const skipped = response.data.skipped || []
      const numbers = new Set(created.map(entry => entry.numero))
      setItems(current => current.map(item => numbers.has(item.numero) ? { ...item, imported: true } : item))
      const lines = [`Importate ${created.length} SOP su ${importable.length}.`]
      created.filter(entry => !entry.pdf).forEach(entry => lines.push(`${entry.numero}: conversione in PDF non riuscita, salvato il file originale.`))
      skipped.forEach(entry => lines.push(`${entry.numero || entry.filename}: ${entry.motivo}`))
      alert(lines.join('\n'))
      onImported?.(created)
    } catch (error) {
      alert('Errore importazione: ' + (error.response?.data?.detail || error.message))
    } finally {
      setImporting(false)
    }
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl w-full max-w-6xl h-[92vh] flex flex-col overflow-hidden shadow-2xl">
        <div className="bg-amber-700 text-white px-6 py-4 flex items-center justify-between">
          <h2 className="text-lg font-bold">Importa SOP</h2>
          <button type="button" onClick={onClose} aria-label="Chiudi" className="p-1.5 rounded hover:bg-amber-600">
            <X size={20} />
          </button>
        </div>

        {!items.length ? (
          <div className="flex-1 p-8 flex flex-col items-center justify-center overflow-y-auto">
            <div
              onClick={() => fileRef.current?.click()}
              onDragOver={event => { event.preventDefault(); setDragOver(true) }}
              onDragLeave={() => setDragOver(false)}
              onDrop={handleDrop}
              className={`w-full max-w-2xl border-2 border-dashed rounded-xl p-10 text-center cursor-pointer transition-all ${
                dragOver ? 'border-amber-500 bg-amber-50' : 'border-gray-300 hover:border-amber-500 hover:bg-amber-50'
              }`}
            >
              <input ref={fileRef} type="file" accept=".pptx,.ppt,.pdf" multiple onChange={event => addFiles(event.target.files)} className="hidden" />
              <Upload className="mx-auto text-gray-400 mb-3" size={44} />
              <p className="font-semibold">Trascina qui le SOP oppure clicca per selezionarle</p>
              <p className="text-sm text-gray-500 mt-1">Fino a 10 file PowerPoint o PDF per volta</p>
            </div>

            {files.length > 0 && (
              <div className="w-full max-w-2xl mt-5 border rounded-lg overflow-hidden">
                {files.map((file, index) => (
                  <div key={`${file.name}-${file.size}`} className="px-4 py-3 border-b last:border-b-0 flex items-center gap-3">
                    <FileText size={18} className="text-red-600" />
                    <span className="flex-1 text-sm truncate">{file.name}</span>
                    <span className="text-xs text-gray-400">{formatMb(file.size)}</span>
                    <button type="button" onClick={() => removeFile(index)} aria-label={`Rimuovi ${file.name}`} className="text-red-500 hover:bg-red-50 p-1 rounded">
                      <Trash2 size={15} />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <button
              type="button"
              onClick={analyze}
              disabled={!files.length || analyzing}
              className="mt-5 px-6 py-2.5 bg-amber-700 text-white rounded-lg disabled:opacity-50"
            >
              {analyzing ? 'Analisi in corso...' : `Analizza ${files.length || ''} file`}
            </button>
          </div>
        ) : (
          <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-[260px_1fr]">
            <aside className="border-b md:border-b-0 md:border-r bg-gray-50 overflow-y-auto max-h-40 md:max-h-none">
              <div className="p-3 border-b text-sm font-medium">
                {successCount} di {items.length} analizzati
              </div>
              {items.map((item, index) => (
                <button
                  type="button"
                  key={`${item.filename}-${index}`}
                  onClick={() => setSelectedIndex(index)}
                  className={`w-full text-left p-3 border-b ${selectedIndex === index ? 'bg-amber-50 border-l-4 border-l-amber-600' : 'hover:bg-white'}`}
                >
                  <div className="flex gap-2 items-start">
                    {item.error || (!item.categoria && !item.imported) || (item.warnings?.length && !item.imported)
                      ? <AlertTriangle size={17} className="text-amber-600 mt-0.5 shrink-0" />
                      : <CheckCircle2 size={17} className="text-green-600 mt-0.5 shrink-0" />}
                    <div className="min-w-0">
                      <div className="text-sm font-medium truncate">{item.numero || item.filename}</div>
                      <div className="text-xs text-gray-500 truncate mt-1">{item.titolo || item.error}</div>
                      {item.imported && <div className="text-xs text-green-600 mt-1">Importata</div>}
                    </div>
                  </div>
                </button>
              ))}
            </aside>

            <main className="min-h-0 overflow-y-auto p-4 md:p-6">
              {selected?.error ? (
                <div className="bg-red-50 border border-red-200 text-red-700 rounded-lg p-5">{selected.filename}: {selected.error}</div>
              ) : selected ? (
                <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_340px] gap-6">
                  <div className="border rounded-lg bg-gray-50 min-h-[200px] p-6 flex flex-col items-center justify-center text-center gap-2">
                    <FileText size={48} className="text-red-600" />
                    <div className="font-medium break-all">{selected.filename}</div>
                    <div className="text-xs text-gray-500">{formatMb(selected.original_size)}</div>
                    <div className="text-xs text-gray-500 max-w-sm">
                      {selected.powerpoint
                        ? 'Il PowerPoint viene convertito in PDF e compresso. L\'originale resta scaricabile.'
                        : 'Il PDF viene compresso automaticamente.'}
                    </div>
                  </div>
                  <div className="space-y-3">
                    <Field label="Numero SOP di sistema" value={selected.numero} onChange={value => updateSelected({ numero: value })} />
                    <Field label="Titolo" value={selected.titolo} onChange={value => updateSelected({ titolo: value })} />
                    <label className="block">
                      <span className="block text-xs font-medium text-gray-600 mb-1">Categoria *</span>
                      <select
                        value={selected.categoria || ''}
                        disabled={selected.imported}
                        onChange={event => setCategoria(event.target.value)}
                        className={`w-full border rounded-lg px-3 py-2 text-sm ${!selected.categoria && !selected.imported ? 'border-amber-500' : ''}`}
                      >
                        <option value="">Seleziona</option>
                        {categorie.map(c => <option key={c._id || c.label} value={c.label}>{c.label}</option>)}
                      </select>
                    </label>
                    <Select
                      label="Reparto"
                      value={selected.reparto}
                      options={reparti.map(reparto => reparto.nome)}
                      disabled={selected.imported}
                      onChange={value => updateSelected({ reparto: value, linea: '', macchina: '' })}
                    />
                    <div className="grid grid-cols-2 gap-3">
                      <Select
                        label="Linea"
                        value={selected.linea}
                        options={lineeDi(selected.reparto).map(linea => linea.nome)}
                        disabled={selected.imported || !selected.reparto}
                        onChange={value => updateSelected({ linea: value, macchina: '' })}
                      />
                      <Select
                        label="Macchina"
                        value={selected.macchina}
                        options={macchineDi(selected.reparto, selected.linea)}
                        disabled={selected.imported || !selected.linea}
                        onChange={value => updateSelected({ macchina: value })}
                      />
                    </div>
                    {items.filter(item => !item.error && !item.imported).length > 1 && (
                      <button type="button" onClick={applyLocationToAll} disabled={!selected.reparto} className="text-xs text-amber-800 hover:underline disabled:opacity-40">
                        Applica reparto, linea, macchina e autore a tutte le SOP
                      </button>
                    )}
                    <div>
                      <span className="block text-xs font-medium text-gray-600 mb-1">Autore</span>
                      <UserPicker
                        value={selected.autore_nome ? { id: selected.autore_id || null, name: selected.autore_nome } : null}
                        onChange={picked => updateSelected({ autore_id: picked?.id || '', autore_nome: picked?.name || '' })}
                        mode="single"
                        placeholder="Cerca autore..."
                        disabled={selected.imported}
                      />
                    </div>
                    <Field label="Codice storico" value={selected.numero_originale} onChange={value => updateSelected({ numero_originale: value })} />
                    {selected.warnings?.length > 0 && !selected.imported && (
                      <div className="text-xs text-amber-700 space-y-0.5">
                        {selected.warnings.map(warning => <div key={warning}>{warning}</div>)}
                      </div>
                    )}
                  </div>
                </div>
              ) : null}
            </main>
          </div>
        )}

        <div className="border-t bg-gray-50 px-6 py-3 flex justify-between items-center gap-4">
          <button type="button" onClick={onClose} className="px-4 py-2 border rounded-lg">Chiudi</button>
          {importing && <span className="text-xs text-gray-500">Conversione e compressione in corso, può richiedere alcuni minuti.</span>}
          {items.length > 0 && (
            <button
              type="button"
              onClick={importAll}
              disabled={importing || importable.length === 0}
              className="px-6 py-2 bg-amber-700 text-white rounded-lg disabled:opacity-50"
            >
              {importing ? 'Importazione...' : `Importa ${importable.length} SOP`}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

function Field({ label, value, onChange, type = 'text' }) {
  return (
    <label className="block">
      <span className="block text-xs font-medium text-gray-600 mb-1">{label}</span>
      <input type={type} value={value || ''} onChange={event => onChange(event.target.value)} className="w-full border rounded-lg px-3 py-2 text-sm" />
    </label>
  )
}

function Select({ label, value, options, onChange, disabled = false }) {
  const list = value && !options.includes(value) ? [value, ...options] : options
  return (
    <label className="block">
      <span className="block text-xs font-medium text-gray-600 mb-1">{label}</span>
      <select value={value || ''} disabled={disabled} onChange={event => onChange(event.target.value)} className="w-full border rounded-lg px-3 py-2 text-sm disabled:bg-gray-100">
        <option value="">Seleziona</option>
        {list.map(option => <option key={option} value={option}>{option}</option>)}
      </select>
    </label>
  )
}
