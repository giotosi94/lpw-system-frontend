import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { CheckCircle2, Download, FileSpreadsheet } from 'lucide-react'
import api from '../services/api'
import { DocumentoViewer } from '../components/opl/DocumentoModals'
import { STATO_BADGE, downloadBlob, formatDateTime, getFileType, numeroBreve, useBlobUrl } from '../components/opl/documentUtils'

export default function DocumentoViewPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [doc, setDoc] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [lettura, setLettura] = useState(null)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError('')
    setDoc(null)
    setLettura(null)
    api.get(`/documenti/${id}`)
      .then(res => { if (!cancelled) setDoc(res.data) })
      .catch(err => { if (!cancelled) setError(err.response?.status === 404 ? 'Documento non trovato.' : 'Impossibile caricare il documento.') })
      .finally(() => { if (!cancelled) setLoading(false) })
    api.get(`/opl-letture/${id}/mia-lettura`)
      .then(res => { if (!cancelled) setLettura(res.data?.da_leggere ? res.data : null) })
      .catch(() => { if (!cancelled) setLettura(null) })
    return () => { cancelled = true }
  }, [id])

  const fileType = getFileType(doc?.file_name)
  const canShow = Boolean(doc) && (fileType === 'pdf' || fileType === 'image')
  const { url, loading: fileLoading, error: fileError } = useBlobUrl(`/documenti/${id}/file`, canShow)

  if (loading) {
    return <div className="lpw-card p-12 text-center text-gray-400">Caricamento documento...</div>
  }
  if (error || !doc) {
    return <div className="lpw-card p-12 text-center text-gray-600">{error || 'Documento non disponibile.'}</div>
  }

  const originalLabel = doc.excel_file_id ? 'Excel' : doc.originale_file_id ? 'PowerPoint' : null
  const meta = [doc.categoria, doc.reparto, doc.linea, doc.macchina].filter(Boolean)

  return (
    <div className="max-w-5xl mx-auto space-y-4">
      <div className="lpw-card p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <span className="font-mono text-sm font-bold text-primary">{doc.tipo} {numeroBreve(doc.numero)}</span>
              <span className="lpw-badge lpw-badge-info">v{doc.versione || 1} · ultima versione</span>
              <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${STATO_BADGE[doc.stato] || STATO_BADGE.Bozza}`}>{doc.stato}</span>
            </div>
            <h1 className="text-xl font-bold text-gray-900 break-words">{doc.titolo}</h1>
            {meta.length > 0 && <p className="text-xs text-gray-500 mt-1">{meta.join(' · ')}</p>}
            <p className="text-xs text-gray-400 mt-1">Aggiornato il {formatDateTime(doc.updated_at)}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {lettura && (
              <button
                type="button"
                onClick={() => navigate(`/da-leggere?opl=${encodeURIComponent(id)}&lettura=${encodeURIComponent(lettura.lettura_id)}`)}
                className="bg-green-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-green-700 flex items-center gap-2"
              >
                <CheckCircle2 size={16} /> Conferma lettura
              </button>
            )}
            {!doc.originale_file_id && (
              <button
                type="button"
                onClick={() => downloadBlob(`/documenti/${id}/file`, doc.file_name)}
                className="border border-gray-300 bg-white rounded-lg px-3 py-2 text-sm flex items-center gap-1.5 hover:bg-gray-50"
              >
                <Download size={15} /> Scarica
              </button>
            )}
            {originalLabel && (
              <button
                type="button"
                onClick={() => downloadBlob(`/documenti/${id}/originale`, doc.file_name_originale || doc.numero)}
                className="border border-green-600 text-green-700 bg-white rounded-lg px-3 py-2 text-sm flex items-center gap-1.5 hover:bg-green-50"
              >
                <FileSpreadsheet size={15} /> {originalLabel}
              </button>
            )}
          </div>
        </div>
      </div>

      {doc.archiviato && (
        <div role="status" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          Questo documento è stato archiviato e non è più in uso.
        </div>
      )}
      {!doc.archiviato && doc.stato !== 'Approvato' && (
        <div role="status" className="rounded-lg border border-yellow-200 bg-yellow-50 px-4 py-3 text-sm text-yellow-800">
          Questa versione è in revisione e potrebbe non essere definitiva.
        </div>
      )}

      <div className="lpw-card overflow-hidden">
        <DocumentoViewer url={url} loading={canShow && fileLoading} error={fileError} fileType={fileType} title={doc.titolo} className="h-[75vh] bg-gray-100" />
      </div>
    </div>
  )
}
