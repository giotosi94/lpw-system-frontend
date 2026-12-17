import { useEffect } from 'react'
import { X } from 'lucide-react'
import { iniziali } from './masterplanUtils'

export const inputClass = 'w-full border rounded-lg px-3 py-2 text-sm'

const AVATAR_COLORI = ['#3b82f6', '#16a34a', '#9333ea', '#db2777', '#4f46e5', '#ca8a04', '#ea580c']

export function errorText(err, fallback) {
  const detail = err && err.response && err.response.data ? err.response.data.detail : null
  if (typeof detail === 'string') return detail
  if (Array.isArray(detail) && detail.length) return detail.map(item => item.msg).filter(Boolean).join(' · ')
  return fallback
}

export function Modal({ title, subtitle, onClose, children, wide = false }) {
  useEffect(() => {
    const onKey = event => { if (event.key === 'Escape') onClose() }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])
  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div role="dialog" aria-modal="true" aria-label={title} className={`bg-white rounded-xl w-full ${wide ? 'max-w-4xl' : 'max-w-2xl'} max-h-[90vh] overflow-y-auto shadow-2xl`}>
        <div className="bg-primary text-white px-5 py-3 rounded-t-xl flex items-center justify-between gap-3 sticky top-0 z-10">
          <div className="min-w-0">
            <h2 className="text-lg font-bold">{title}</h2>
            {subtitle && <p className="text-xs opacity-80 truncate">{subtitle}</p>}
          </div>
          <button type="button" onClick={onClose} aria-label="Chiudi" className="p-1.5 rounded hover:bg-primary-light"><X size={20} /></button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  )
}

export function Field({ label, children, hint }) {
  return (
    <label className="block">
      <span className="block text-xs font-medium text-gray-600 mb-1">{label}</span>
      {children}
      {hint && <span className="block text-xs text-gray-500 mt-1">{hint}</span>}
    </label>
  )
}

export function Toggle({ active, onClick, children, title }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      title={title}
      className={`px-3 py-1.5 rounded-lg text-sm border transition-colors ${active ? 'bg-primary text-white border-primary' : 'bg-white text-gray-700 border-warm-border hover:border-primary'}`}
    >
      {children}
    </button>
  )
}

export function PersonChip({ name, size = 22 }) {
  if (!name) return null
  const colore = AVATAR_COLORI[name.charCodeAt(0) % AVATAR_COLORI.length]
  return (
    <span className="inline-flex items-center gap-1.5 max-w-full">
      <span
        className="inline-flex shrink-0 items-center justify-center rounded-full font-bold text-white"
        style={{ width: size, height: size, fontSize: size * 0.42, backgroundColor: colore }}
        aria-hidden="true"
      >
        {iniziali(name)}
      </span>
      <span className="truncate text-sm">{name}</span>
    </span>
  )
}

export function StatoBadge({ label, color, automatico }) {
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-sm">
      <span className="inline-block h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: color }} aria-hidden="true" />
      <span>{label}</span>
      {automatico && <span className="text-[10px] uppercase tracking-wide text-gray-500" title="Aggiornato dal progetto collegato">auto</span>}
    </span>
  )
}
