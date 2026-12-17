import { useEffect, useRef, useState } from 'react'
import { X } from 'lucide-react'
import { COLUMN_MAX_WIDTH, iniziali } from './masterplanUtils'

export const inputClass = 'w-full border rounded-lg px-3 py-2 text-sm'

const AVATAR_COLORI = ['#3b82f6', '#16a34a', '#9333ea', '#db2777', '#4f46e5', '#ca8a04', '#ea580c']

export function errorText(err, fallback) {
  const detail = err && err.response && err.response.data ? err.response.data.detail : null
  if (typeof detail === 'string') return detail
  if (Array.isArray(detail) && detail.length) return detail.map(item => item.msg).filter(Boolean).join(' · ')
  return fallback
}

export function Modal({ title, subtitle, onClose, children, wide = false, extraWide = false }) {
  useEffect(() => {
    const onKey = event => { if (event.key === 'Escape') onClose() }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])
  const larghezza = extraWide ? 'max-w-6xl' : wide ? 'max-w-4xl' : 'max-w-2xl'
  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div role="dialog" aria-modal="true" aria-label={title} className={`bg-white rounded-xl w-full ${larghezza} max-h-[90vh] overflow-y-auto shadow-2xl`}>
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
    <span className="inline-flex items-center gap-1.5 text-sm">
      <span className="inline-block h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: color }} aria-hidden="true" />
      <span className="truncate">{label}</span>
      {automatico && <span className="text-[10px] uppercase tracking-wide text-gray-500" title="Aggiornato dal progetto collegato">auto</span>}
    </span>
  )
}

export function ColumnResizeHandle({ label, width, min, onResize, onCommit, onReset }) {
  const dragRef = useRef(null)
  const [dragging, setDragging] = useState(false)

  useEffect(() => {
    if (!dragging) return undefined
    const selectPrecedente = document.body.style.userSelect
    const cursorPrecedente = document.body.style.cursor
    document.body.style.userSelect = 'none'
    document.body.style.cursor = 'col-resize'
    return () => {
      document.body.style.userSelect = selectPrecedente
      document.body.style.cursor = cursorPrecedente
    }
  }, [dragging])

  function inizia(event) {
    if (event.button !== undefined && event.button !== 0) return
    event.preventDefault()
    event.stopPropagation()
    dragRef.current = { startX: event.clientX, startWidth: width }
    if (event.currentTarget.setPointerCapture) event.currentTarget.setPointerCapture(event.pointerId)
    setDragging(true)
  }

  function muovi(event) {
    if (!dragRef.current) return
    onResize(dragRef.current.startWidth + event.clientX - dragRef.current.startX, false)
  }

  function finisci(event) {
    if (!dragRef.current) return
    dragRef.current = null
    setDragging(false)
    if (event.currentTarget.hasPointerCapture && event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }
    onCommit()
  }

  function tasto(event) {
    const passo = event.shiftKey ? 40 : 10
    if (event.key === 'ArrowLeft') {
      event.preventDefault()
      onResize(width - passo, true)
    } else if (event.key === 'ArrowRight') {
      event.preventDefault()
      onResize(width + passo, true)
    } else if (event.key === 'Home') {
      event.preventDefault()
      onReset()
    }
  }

  return (
    <span
      role="separator"
      aria-orientation="vertical"
      aria-label={`Larghezza colonna ${label}`}
      aria-valuenow={Math.round(width)}
      aria-valuemin={min}
      aria-valuemax={COLUMN_MAX_WIDTH}
      tabIndex={0}
      title="Trascina per ridimensionare. Doppio clic per ripristinare."
      onPointerDown={inizia}
      onPointerMove={muovi}
      onPointerUp={finisci}
      onPointerCancel={finisci}
      onDoubleClick={event => { event.stopPropagation(); onReset() }}
      onClick={event => event.stopPropagation()}
      onKeyDown={tasto}
      className={`absolute right-0 top-0 z-10 h-full w-2 cursor-col-resize touch-none select-none after:absolute after:right-0 after:top-1/4 after:h-1/2 after:w-px after:bg-gray-300 hover:after:bg-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${dragging ? 'after:bg-primary' : ''}`}
    />
  )
}
