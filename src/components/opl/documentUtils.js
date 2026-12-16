import { useEffect, useState } from 'react'
import api from '../../services/api'

export const STATO_BADGE = {
  'Bozza': 'bg-gray-100 text-gray-700',
  'In Revisione': 'bg-yellow-100 text-yellow-700',
  'Approvato': 'bg-green-100 text-green-700',
  'Obsoleto': 'bg-red-100 text-red-700',
}

export function getFileType(filename) {
  if (!filename) return 'unknown'
  const ext = filename.split('.').pop().toLowerCase()
  if (ext === 'pdf') return 'pdf'
  if (['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'bmp'].includes(ext)) return 'image'
  return 'unknown'
}

export function numeroBreve(numero) {
  return String(numero || '').replace(/^(OPL|SOP)-/i, '')
}

export function formatDateTime(value) {
  if (!value) return '-'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '-'
  return date.toLocaleString('it-IT', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

export function formatSize(bytes) {
  const value = Number(bytes)
  if (!Number.isFinite(value) || value <= 0) return '-'
  if (value >= 1024 * 1024) return `${(value / 1024 / 1024).toFixed(2)} MB`
  return `${Math.max(1, Math.round(value / 1024))} KB`
}

export async function downloadBlob(path, filename) {
  try {
    const res = await api.get(path, { responseType: 'blob' })
    const url = URL.createObjectURL(res.data)
    const a = document.createElement('a')
    a.href = url
    a.download = filename || 'documento'
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  } catch (err) {
    alert('Errore download: ' + (err.response?.data?.detail || err.message))
  }
}

export function useBlobUrl(path, enabled) {
  const [state, setState] = useState({ url: null, loading: Boolean(enabled), error: '' })

  useEffect(() => {
    if (!enabled) {
      setState({ url: null, loading: false, error: '' })
      return undefined
    }
    let cancelled = false
    let created = null
    setState({ url: null, loading: true, error: '' })
    api.get(path, { responseType: 'blob' })
      .then(res => {
        if (cancelled) return
        created = URL.createObjectURL(res.data)
        setState({ url: created, loading: false, error: '' })
      })
      .catch(err => {
        if (cancelled) return
        setState({ url: null, loading: false, error: err.response?.status === 404 ? 'File non disponibile' : (err.message || 'Errore di caricamento') })
      })
    return () => {
      cancelled = true
      if (created) URL.revokeObjectURL(created)
    }
  }, [path, enabled])

  return state
}
