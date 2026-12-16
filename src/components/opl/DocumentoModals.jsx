import { useRef, useState } from 'react'
import { QRCodeCanvas } from 'qrcode.react'
import { Download, FileSpreadsheet, Upload, X, ZoomIn, ZoomOut } from 'lucide-react'
import api from '../../services/api'
import QuizEditor from './QuizEditor'
import { STATO_BADGE, downloadBlob, formatDateTime, formatSize, getFileType, numeroBreve, useBlobUrl } from './documentUtils'

export function QuestionIcon({ size = 16 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="10" />
      <path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3" />
      <path d="M12 17h.01" />
    </svg>
  )
}

export function QrIcon({ size = 16 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="3" width="6" height="6" rx="1" />
      <rect x="15" y="3" width="6" height="6" rx="1" />
      <rect x="3" y="15" width="6" height="6" rx="1" />
      <path d="M15 15h2v2h-2z" />
      <path d="M20 15v2" />
      <path d="M15 20h2" />
      <path d="M20 20h1" />
    </svg>
  )
}

export function DocumentoViewer({ url, loading, error, fileType, title, className = '' }) {
  const [fit, setFit] = useState(true)
  if (loading) {
    return <div className={`flex items-center justify-center text-gray-500 ${className}`}>Caricamento...</div>
  }
  if (error) {
    return <div className={`flex items-center justify-center p-6 text-center text-red-600 ${className}`}>{error}</div>
  }
  if (fileType === 'pdf' && url) {
    return <iframe src={url} title={title} className={`w-full border-0 bg-white ${className}`} />
  }
  if (fileType === 'image' && url) {
    return (
      <div className={`relative flex justify-center p-2 ${fit ? 'items-center overflow-hidden' : 'items-start overflow-auto'} ${className}`}>
        <button
          type="button"
          onClick={() => setFit(value => !value)}
          className="absolute right-3 top-3 z-10 flex items-center gap-1 rounded bg-white px-2.5 py-1 text-xs text-gray-700 shadow hover:bg-gray-100"
        >
          {fit ? <ZoomIn size={14} /> : <ZoomOut size={14} />}
          {fit ? 'Ingrandisci' : 'Adatta'}
        </button>
        <img
          src={url}
          alt={title}
          onClick={() => setFit(value => !value)}
          className={fit ? 'block max-h-full max-w-full cursor-zoom-in object-contain' : 'block w-full max-w-none cursor-zoom-out'}
        />
      </div>
    )
  }
  return <div className={`flex items-center justify-center text-gray-500 ${className}`}>Anteprima non disponibile, usa Scarica</div>
}

export function DocumentoQuizModal({ doc, onClose, onSaved }) {
  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl w-full max-w-2xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
        <div className="bg-primary text-white px-5 py-3 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-lg font-bold">Domande di verifica</h2>
            <p className="text-xs opacity-80 truncate">{doc.tipo} {numeroBreve(doc.numero)} · {doc.titolo} · v{doc.versione || 1}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Chiudi" className="p-1.5 rounded hover:bg-primary-light"><X size={20} /></button>
        </div>
        <div className="p-5 overflow-y-auto space-y-3">
          <p className="text-xs text-gray-500">
            Puoi modificare le domande in qualsiasi momento, anche dopo la pubblicazione. Valgono per la versione attuale e restano per le prossime. Chi ha già confermato non deve ripetere il test.
          </p>
          <QuizEditor documentoId={doc._id} onSaved={() => { onSaved?.(); onClose() }} />
        </div>
      </div>
    </div>
  )
}

export function NuovaVersioneModal({ doc, onClose, onUploaded }) {
  const isSop = doc.tipo === 'SOP'
  const extensions = isSop ? ['ppt', 'pptx', 'pdf'] : ['xlsx', 'xlsm', 'pdf', 'png', 'jpg', 'jpeg']
  const [file, setFile] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [dragOver, setDragOver] = useState(false)
  const fileRef = useRef(null)
  const next = (doc.versione || 1) + 1

  const pick = selected => {
    if (!selected) return
    const extension = selected.name.split('.').pop().toLowerCase()
    if (!extensions.includes(extension)) {
      setError(`Formato non supportato. Per ${doc.tipo} usa: ${extensions.join(', ')}`)
      return
    }
    setError('')
    setFile(selected)
  }

  const upload = async () => {
    if (!file || busy) return
    setBusy(true)
    setError('')
    try {
      const formData = new FormData()
      formData.append('file', file)
      const res = await api.post(`/documenti/${doc._id}/upload-version`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        timeout: 900000,
      })
      onUploaded?.(res.data)
    } catch (err) {
      setError(typeof err.response?.data?.detail === 'string' ? err.response.data.detail : (err.message || 'Caricamento non riuscito'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl w-full max-w-xl shadow-2xl overflow-hidden">
        <div className="bg-primary text-white px-5 py-3 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-lg font-bold">Nuova versione (v{next})</h2>
            <p className="text-xs opacity-80 truncate">{doc.tipo} {numeroBreve(doc.numero)} · {doc.titolo}</p>
          </div>
          <button type="button" onClick={onClose} disabled={busy} aria-label="Chiudi" className="p-1.5 rounded hover:bg-primary-light disabled:opacity-50"><X size={20} /></button>
        </div>
        <div className="p-5 space-y-4">
          <div
            onClick={() => !busy && fileRef.current?.click()}
            onDragOver={event => { event.preventDefault(); setDragOver(true) }}
            onDragLeave={() => setDragOver(false)}
            onDrop={event => { event.preventDefault(); setDragOver(false); pick(event.dataTransfer.files?.[0]) }}
            className={`border-2 border-dashed rounded-lg p-6 text-center cursor-pointer ${dragOver ? 'border-amber-500 bg-amber-50' : 'border-gray-300 hover:border-amber-500'}`}
          >
            <input ref={fileRef} type="file" accept={extensions.map(extension => `.${extension}`).join(',')} onChange={event => pick(event.target.files?.[0])} className="hidden" />
            {file ? (
              <div>
                <p className="text-sm font-medium break-all">{file.name}</p>
                <p className="text-xs text-gray-500">{formatSize(file.size)}</p>
              </div>
            ) : (
              <div className="text-gray-400 text-sm">
                <Upload className="mx-auto mb-1" size={22} />
                Trascina qui il file oppure clicca
                <div className="text-xs mt-1">{extensions.join(', ')}</div>
              </div>
            )}
          </div>
          <ul className="text-xs text-gray-600 space-y-1 list-disc pl-4">
            <li>Il file viene compresso automaticamente.</li>
            {isSop && <li>Un PowerPoint viene convertito in PDF; l’originale resta scaricabile.</li>}
            {!isSop && doc.excel_file_id && <li>Un Excel viene convertito in immagine, usando lo stesso foglio della versione precedente.</li>}
            <li>La v{doc.versione || 1} resta nello storico, con file e domande.</li>
            <li>La nuova versione è subito <strong>Approvata</strong>. Per assegnare la lettura ai reparti usa poi <strong>Pubblica e assegna</strong> dal menu Azioni.</li>
            {doc.pubblicata && <li>Le letture ancora da fare della v{doc.versione || 1} vengono chiuse. Chi ha già confermato non viene toccato.</li>}
          </ul>
          {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
          {busy && <p className="text-xs text-gray-500">Caricamento e compressione in corso, può richiedere alcuni minuti.</p>}
          <div className="flex justify-end gap-2 pt-3 border-t">
            <button type="button" onClick={onClose} disabled={busy} className="px-4 py-2 border rounded-lg disabled:opacity-50">Annulla</button>
            <button type="button" onClick={upload} disabled={!file || busy} className="px-5 py-2 bg-primary text-white rounded-lg hover:bg-primary-light disabled:opacity-50">
              {busy ? 'Carico...' : `Carica v${next}`}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

export function StoricoVersioniModal({ doc, onClose }) {
  const previous = [...(doc.versioni_precedenti || [])].sort((a, b) => (b.versione || 0) - (a.versione || 0))
  const versions = [
    {
      versione: doc.versione || 1,
      current: true,
      file_name: doc.file_name,
      file_size: doc.file_size,
      file_name_originale: doc.file_name_originale,
      has_original: Boolean(doc.originale_file_id || doc.excel_file_id),
      original_label: doc.excel_file_id ? 'Excel' : 'PowerPoint',
      stato: doc.stato,
      quiz: doc.quiz,
      data: doc.updated_at,
    },
    ...previous.map(item => ({
      versione: item.versione,
      current: false,
      file_name: item.file_name,
      file_size: item.file_size,
      file_name_originale: item.file_name_originale,
      has_original: Boolean(item.originale_file_id || item.excel_file_id),
      original_label: item.excel_file_id ? 'Excel' : 'PowerPoint',
      stato: item.stato,
      quiz: item.quiz,
      data: item.sostituita_il || item.data,
      sostituita_da: item.sostituita_da,
    })),
  ]
  const [selectedVersion, setSelectedVersion] = useState(versions[0].versione)
  const selected = versions.find(item => item.versione === selectedVersion) || versions[0]
  const fileType = getFileType(selected.file_name)
  const canShow = fileType === 'pdf' || fileType === 'image'
  const filePath = selected.current ? `/documenti/${doc._id}/file` : `/documenti/${doc._id}/version/${selected.versione}`
  const originalPath = selected.current ? `/documenti/${doc._id}/originale` : `/documenti/${doc._id}/version/${selected.versione}/originale`
  const { url, loading, error } = useBlobUrl(filePath, canShow)
  const domande = selected.quiz?.domande || []

  return (
    <div className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl w-full max-w-6xl h-[90vh] flex flex-col shadow-2xl overflow-hidden">
        <div className="bg-primary text-white px-5 py-3 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-lg font-bold">Storico versioni</h2>
            <p className="text-xs opacity-80 truncate">{doc.tipo} {numeroBreve(doc.numero)} · {doc.titolo}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Chiudi" className="p-1.5 rounded hover:bg-primary-light"><X size={20} /></button>
        </div>
        <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-[250px_1fr]">
          <aside className="border-b md:border-b-0 md:border-r bg-gray-50 overflow-y-auto max-h-40 md:max-h-none">
            {versions.map(item => (
              <button
                type="button"
                key={item.versione}
                onClick={() => setSelectedVersion(item.versione)}
                className={`w-full text-left px-4 py-3 border-b ${item.versione === selected.versione ? 'bg-amber-50 border-l-4 border-l-amber-600' : 'hover:bg-white'}`}
              >
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-sm">v{item.versione}</span>
                  {item.current && <span className="text-[10px] font-bold uppercase bg-green-100 text-green-700 rounded px-1.5 py-0.5">Attuale</span>}
                </div>
                <div className="text-xs text-gray-500 mt-0.5">
                  {item.current ? 'Aggiornata' : 'Sostituita'} il {formatDateTime(item.data)}
                </div>
                {item.sostituita_da && <div className="text-xs text-gray-400 truncate">da {item.sostituita_da}</div>}
              </button>
            ))}
          </aside>
          <main className="min-h-0 flex flex-col">
            <div className="px-5 py-3 border-b flex flex-wrap items-center gap-3">
              <div className="min-w-0 flex-1">
                <div className="text-sm font-medium truncate" title={selected.file_name}>{selected.file_name || '-'}</div>
                <div className="text-xs text-gray-500 flex flex-wrap items-center gap-2 mt-0.5">
                  <span>{formatSize(selected.file_size)}</span>
                  {selected.stato && <span className={`px-2 py-0.5 rounded-full font-medium ${STATO_BADGE[selected.stato] || STATO_BADGE.Bozza}`}>{selected.stato}</span>}
                </div>
              </div>
              <button
                type="button"
                onClick={() => downloadBlob(filePath, selected.file_name)}
                className="border border-gray-300 bg-white rounded-lg px-3 py-1.5 text-sm flex items-center gap-1.5 hover:bg-gray-50"
              >
                <Download size={15} /> Scarica
              </button>
              {selected.has_original && (
                <button
                  type="button"
                  onClick={() => downloadBlob(originalPath, selected.file_name_originale || `${doc.numero}_v${selected.versione}`)}
                  className="border border-green-600 text-green-700 bg-white rounded-lg px-3 py-1.5 text-sm flex items-center gap-1.5 hover:bg-green-50"
                >
                  <FileSpreadsheet size={15} /> {selected.original_label}
                </button>
              )}
            </div>
            <div className="flex-1 min-h-0 bg-gray-100">
              <DocumentoViewer url={url} loading={loading} error={error} fileType={fileType} title={`${doc.numero} v${selected.versione}`} className="h-full" />
            </div>
            <div className="border-t px-5 py-3 max-h-48 overflow-y-auto">
              {domande.length === 0 ? (
                <p className="text-xs text-gray-400">Nessuna domanda salvata con questa versione.</p>
              ) : (
                <details>
                  <summary className="cursor-pointer text-sm font-medium">Domande di questa versione ({domande.length}) · soglia {selected.quiz?.soglia || 80}%</summary>
                  <ol className="mt-2 space-y-2 text-sm list-decimal pl-5">
                    {domande.map((domanda, index) => (
                      <li key={index}>
                        <div className="font-medium">{domanda.testo}</div>
                        <ul className="text-xs text-gray-600 mt-0.5">
                          {(domanda.risposte || []).map((risposta, choice) => (
                            <li key={choice} className={choice === domanda.corretta ? 'font-semibold text-green-700' : ''}>
                              {choice === domanda.corretta ? '✓ ' : '• '}{risposta}
                            </li>
                          ))}
                        </ul>
                      </li>
                    ))}
                  </ol>
                </details>
              )}
            </div>
          </main>
        </div>
      </div>
    </div>
  )
}

export function DocumentoQrModal({ doc, onClose }) {
  const holder = useRef(null)
  const [copied, setCopied] = useState(false)
  const url = `${window.location.origin}/documento/${doc._id}`
  const label = `${doc.tipo} ${numeroBreve(doc.numero)}`

  const makePng = () => {
    const source = holder.current?.querySelector('canvas')
    if (!source) return null
    const pad = 24
    const canvas = document.createElement('canvas')
    canvas.width = source.width + pad * 2
    canvas.height = source.height + pad * 2
    const context = canvas.getContext('2d')
    context.fillStyle = '#ffffff'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.drawImage(source, pad, pad)
    return canvas.toDataURL('image/png')
  }

  const download = () => {
    const data = makePng()
    if (!data) return
    const link = document.createElement('a')
    link.href = data
    link.download = `${label.replace(/\s+/g, '-')}-QR.png`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  const print = () => {
    const data = makePng()
    if (!data) return
    const win = window.open('', '_blank', 'width=640,height=820')
    if (!win) {
      alert('Il browser ha bloccato la finestra di stampa. Consenti i popup per questo sito.')
      return
    }
    const safe = value => String(value || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    win.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${safe(label)}</title><style>body{font-family:Arial,sans-serif;text-align:center;padding:32px}h1{font-size:28px;margin:0 0 6px}h2{font-size:18px;font-weight:normal;margin:0 0 24px}img{width:360px;height:360px}p{font-size:12px;color:#555}</style></head><body><h1>${safe(label)}</h1><h2>${safe(doc.titolo)}</h2><img src="${data}" alt="QR code"><p>Scansiona per aprire sempre l'ultima versione</p></body></html>`)
    win.document.close()
    win.focus()
    setTimeout(() => win.print(), 300)
  }

  const copy = () => {
    if (!navigator.clipboard) return
    navigator.clipboard.writeText(url).then(() => setCopied(true)).catch(() => setCopied(false))
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4" onClick={onClose}>
      <div className="bg-white rounded-xl w-full max-w-md shadow-2xl overflow-hidden" onClick={event => event.stopPropagation()}>
        <div className="bg-primary text-white px-5 py-3 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-lg font-bold">QR code</h2>
            <p className="text-xs opacity-80 truncate">{label} · {doc.titolo}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Chiudi" className="p-1.5 rounded hover:bg-primary-light"><X size={20} /></button>
        </div>
        <div className="p-5 text-center space-y-4">
          <div ref={holder} className="inline-block bg-white p-3 border rounded-lg">
            <QRCodeCanvas value={url} size={240} level="M" />
          </div>
          <p className="text-xs text-gray-600">
            Il QR apre sempre la versione più recente (ora v{doc.versione || 1}). Funziona da dispositivi che raggiungono LPW, dopo il login.
          </p>
          <p className="text-[11px] text-gray-400 break-all">{url}</p>
          <div className="flex flex-wrap justify-center gap-2">
            <button type="button" onClick={print} className="px-4 py-2 bg-primary text-white rounded-lg text-sm hover:bg-primary-light">Stampa</button>
            <button type="button" onClick={download} className="px-4 py-2 border rounded-lg text-sm hover:bg-gray-50">Scarica PNG</button>
            <button type="button" onClick={copy} className="px-4 py-2 border rounded-lg text-sm hover:bg-gray-50">{copied ? 'Link copiato' : 'Copia link'}</button>
          </div>
        </div>
      </div>
    </div>
  )
}
