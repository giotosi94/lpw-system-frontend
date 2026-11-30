import { Fragment, useState, useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { ChevronLeft, ChevronRight, X } from 'lucide-react'
import api from '../../services/api'

export const FONTI_CALENDARIO = [
  { id: 'segnalazioni_sicurezza', label: 'Segnalazioni Sicurezza', tipo: 'Sicurezza', vuoto: 'Nessuna segnalazione' },
  { id: 'segnalazioni_ambiente', label: 'Segnalazioni Ambiente', tipo: 'Ambiente', vuoto: 'Nessuna segnalazione' },
]

export const CALENDARIO_DEFAULTS = {
  coloreVuoto: '#ecfdf5',
  coloreEventi: '#fde68a',
  coloreSoglia: '#fca5a5',
  soglia: 3,
  evidenziaGravi: true,
}

const MESI = ['Gennaio', 'Febbraio', 'Marzo', 'Aprile', 'Maggio', 'Giugno', 'Luglio', 'Agosto', 'Settembre', 'Ottobre', 'Novembre', 'Dicembre']
const GIORNI = ['Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab', 'Dom']
const GRAVI = ['Alta', 'Critica']
const POPOVER_WIDTH = 300
const WEEKEND_STYLE = { backgroundColor: '#f3f4f6', color: '#1f2937' }

function isoDate(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function isoWeek(year, month, day) {
  const thursday = new Date(Date.UTC(year, month - 1, day))
  const weekday = (thursday.getUTCDay() + 6) % 7
  thursday.setUTCDate(thursday.getUTCDate() + 3 - weekday)
  const yearStart = Date.UTC(thursday.getUTCFullYear(), 0, 1)
  return Math.floor((thursday.getTime() - yearStart) / 604800000) + 1
}

function validColor(value, fallback) {
  return /^#[0-9a-f]{6}$/i.test(String(value || '')) ? value : fallback
}

function textColor(hex) {
  const n = parseInt(hex.slice(1), 16)
  const lum = (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255
  return lum > 0.6 ? '#1f2937' : '#ffffff'
}

function formatDay(iso) {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' })
}

function gravitaClass(value) {
  if (value === 'Critica') return 'bg-red-100 text-red-800'
  if (value === 'Alta') return 'bg-orange-100 text-orange-800'
  if (value === 'Media') return 'bg-yellow-100 text-yellow-800'
  if (value === 'Bassa') return 'bg-green-100 text-green-800'
  return 'bg-gray-100 text-gray-600'
}

function readReparto(key, fallback) {
  try {
    return key ? window.localStorage.getItem(key) ?? fallback : fallback
  } catch {
    return fallback
  }
}

function saveReparto(key, value) {
  if (!key) return
  try {
    window.localStorage.setItem(key, value)
  } catch {
    return
  }
}

export default function CalendarioEventiWidget({ config = {}, dashboardId, widgetId }) {
  const fonte = FONTI_CALENDARIO.find(f => f.id === config.fonte) || FONTI_CALENDARIO[0]
  const title = config.titolo || fonte.label
  const coloreVuoto = validColor(config.coloreVuoto, CALENDARIO_DEFAULTS.coloreVuoto)
  const coloreEventi = validColor(config.coloreEventi, CALENDARIO_DEFAULTS.coloreEventi)
  const coloreSoglia = validColor(config.coloreSoglia, CALENDARIO_DEFAULTS.coloreSoglia)
  const sogliaNum = Number(config.soglia)
  const soglia = Number.isInteger(sogliaNum) && sogliaNum >= 1 ? sogliaNum : CALENDARIO_DEFAULTS.soglia
  const evidenziaGravi = config.evidenziaGravi !== false

  const today = new Date()
  const todayIso = isoDate(today)
  const [anno, setAnno] = useState(today.getFullYear())
  const [mese, setMese] = useState(today.getMonth() + 1)
  const [selected, setSelected] = useState(todayIso)
  const defaultReparto = config.filterReparto || ''
  const repartoKey = dashboardId && widgetId
    ? `lpw:calendario:reparto:${JSON.stringify([dashboardId, widgetId, fonte.id])}`
    : null
  const [reparto, setReparto] = useState(() => readReparto(repartoKey, defaultReparto))
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [popover, setPopover] = useState(null)
  const popoverRef = useRef(null)

  useEffect(() => {
    setPopover(null)
    setReparto(readReparto(repartoKey, defaultReparto))
  }, [repartoKey, defaultReparto])

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    const params = { anno, mese, tipo: fonte.tipo }
    if (reparto) params.reparto = reparto
    api.get('/segnalazioni/calendario', { params })
      .then(res => { if (active) setData(res.data) })
      .catch(err => {
        console.error(err)
        if (active) {
          setData(null)
          setError('Dati non disponibili')
        }
      })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [anno, mese, fonte.tipo, reparto])

  useEffect(() => {
    if (!popover) return
    const close = () => setPopover(null)
    const onKey = e => { if (e.key === 'Escape') close() }
    const onDown = e => { if (popoverRef.current && !popoverRef.current.contains(e.target)) close() }
    window.addEventListener('keydown', onKey)
    window.addEventListener('resize', close)
    window.addEventListener('scroll', close, true)
    document.addEventListener('mousedown', onDown)
    document.addEventListener('touchstart', onDown)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('resize', close)
      window.removeEventListener('scroll', close, true)
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('touchstart', onDown)
    }
  }, [popover])

  const giorni = {}
  for (const g of data?.giorni || []) giorni[g.data] = g
  const reparti = data?.reparti || []
  const repartiOptions = reparto && !reparti.includes(reparto) ? [reparto, ...reparti] : reparti

  const firstDay = new Date(anno, mese - 1, 1)
  const offset = (firstDay.getDay() + 6) % 7
  const daysInMonth = new Date(anno, mese, 0).getDate()
  const cells = []
  for (let i = 0; i < offset; i++) cells.push(null)
  for (let d = 1; d <= daysInMonth; d++) cells.push(isoDate(new Date(anno, mese - 1, d)))
  while (cells.length % 7) cells.push(null)
  const weeks = Array.from({ length: cells.length / 7 }, (_, row) => ({
    number: isoWeek(anno, mese, 1 - offset + row * 7),
    days: cells.slice(row * 7, row * 7 + 7),
  }))

  const changeMonth = step => {
    setPopover(null)
    const d = new Date(anno, mese - 1 + step, 1)
    setAnno(d.getFullYear())
    setMese(d.getMonth() + 1)
  }

  const goToday = () => {
    setPopover(null)
    setAnno(today.getFullYear())
    setMese(today.getMonth() + 1)
    setSelected(todayIso)
  }

  const cellStyle = iso => {
    const info = giorni[iso]
    const count = info?.count || 0
    let bg = null
    if (count > 0) {
      bg = count >= soglia || (evidenziaGravi && GRAVI.includes(info.max_gravita)) ? coloreSoglia : coloreEventi
    } else if (!loading && !error && iso <= todayIso) {
      bg = coloreVuoto
    }
    return bg ? { backgroundColor: bg, color: textColor(bg) } : undefined
  }

  const openDay = (iso, event) => {
    setSelected(iso)
    if (popover?.iso === iso) {
      setPopover(null)
      return
    }
    const rect = event.currentTarget.getBoundingClientRect()
    const width = Math.min(POPOVER_WIDTH, window.innerWidth - 16)
    const left = Math.max(8, Math.min(rect.left + rect.width / 2 - width / 2, window.innerWidth - width - 8))
    const below = window.innerHeight - rect.bottom
    const placeAbove = below < 220 && rect.top > below
    setPopover({
      iso,
      width,
      left,
      top: placeAbove ? undefined : rect.bottom + 6,
      bottom: placeAbove ? window.innerHeight - rect.top + 6 : undefined,
      maxHeight: Math.max(140, (placeAbove ? rect.top : below) - 20),
    })
  }

  const popoverInfo = popover ? giorni[popover.iso] : null

  return (
    <section className="flex h-full min-w-0 flex-col overflow-hidden rounded-xl border border-gray-200 bg-white p-3 shadow-sm">
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b pb-2 pr-14">
        <h3 className="min-w-0 truncate text-sm font-semibold">
          {title}
        </h3>
        <select
          value={reparto}
          onChange={e => {
            const value = e.target.value
            setPopover(null)
            setReparto(value)
            saveReparto(repartoKey, value)
          }}
          onMouseDown={e => e.stopPropagation()}
          aria-label="Filtra per reparto"
          className="calendario-eventi-controls max-w-[11rem] rounded-md border px-2 py-1 text-xs"
        >
          <option value="">Tutti i reparti</option>
          {repartiOptions.map(r => <option key={r} value={r}>{r}</option>)}
        </select>
      </header>

      <div className="calendario-eventi-controls flex shrink-0 items-center justify-between gap-2 py-2" onMouseDown={e => e.stopPropagation()}>
        <button type="button" onClick={() => changeMonth(-1)} aria-label="Mese precedente" className="rounded p-1 text-gray-600 hover:bg-gray-100">
          <ChevronLeft size={18} />
        </button>
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold">{MESI[mese - 1]} {anno}</span>
          {(anno !== today.getFullYear() || mese !== today.getMonth() + 1 || selected !== todayIso) && (
            <button type="button" onClick={goToday} className="rounded border px-2 py-0.5 text-xs text-primary hover:bg-gray-100">Oggi</button>
          )}
        </div>
        <button type="button" onClick={() => changeMonth(1)} aria-label="Mese successivo" className="rounded p-1 text-gray-600 hover:bg-gray-100">
          <ChevronRight size={18} />
        </button>
      </div>

      <div className="calendario-eventi-controls flex min-h-0 flex-1 flex-col" onMouseDown={e => e.stopPropagation()}>
        <div className="grid shrink-0 grid-cols-[1.65rem_repeat(7,minmax(0,1fr))] gap-1 pb-1">
          <span aria-hidden="true" />
          {GIORNI.map(g => <div key={g} className="text-center text-[11px] font-medium uppercase text-gray-500">{g}</div>)}
        </div>
        <div className="grid min-h-0 flex-1 grid-cols-[1.65rem_repeat(7,minmax(0,1fr))] gap-1" style={{ gridAutoRows: 'minmax(2rem, 1fr)' }}>
          {weeks.map(({ number, days }) => (
            <Fragment key={number}>
              <span
                aria-label={`Settimana ${number}`}
                className="self-center text-center text-[10px] font-medium leading-none tabular-nums text-gray-500"
              >
                W{String(number).padStart(2, '0')}
              </span>
              {days.map((iso, index) => {
                if (!iso) return <div key={`vuoto-${index}`} />
                const count = giorni[iso]?.count || 0
                const isWeekend = index >= 5
                const eventStyle = cellStyle(iso)
                const isSelected = iso === selected
                const isToday = iso === todayIso
                return (
                  <button
                    key={iso}
                    type="button"
                    onClick={e => openDay(iso, e)}
                    aria-pressed={isSelected}
                    aria-current={isToday ? 'date' : undefined}
                    aria-label={`${formatDay(iso)}: ${count} ${count === 1 ? 'segnalazione' : 'segnalazioni'}`}
                    style={isWeekend ? WEEKEND_STYLE : eventStyle}
                    className={`relative grid min-w-0 place-items-center rounded-md border px-0.5 pt-2.5 text-xs transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${isSelected ? 'border-primary ring-1 ring-inset ring-primary' : 'border-gray-200 hover:border-gray-400'}`}
                  >
                    <span className={`absolute right-0.5 top-0.5 rounded px-0.5 text-[11px] leading-3 tabular-nums ${isToday ? 'bg-primary font-bold text-white' : 'font-medium'}`}>
                      {Number(iso.slice(8))}
                    </span>
                    {count > 0 && (
                      <span
                        className="max-w-full truncate rounded-full bg-white px-1 text-base font-bold leading-none tabular-nums text-gray-800"
                        style={isWeekend ? eventStyle : undefined}
                      >{count}</span>
                    )}
                  </button>
                )
              })}
            </Fragment>
          ))}
        </div>
      </div>

      <div className="h-4 shrink-0 pt-1 text-xs" aria-live="polite">
        {loading ? <span className="text-gray-400">Caricamento...</span> : error ? <span className="text-red-700">{error}</span> : null}
      </div>

      {popover && createPortal(
        <div
          ref={popoverRef}
          role="dialog"
          aria-label={`Segnalazioni del ${formatDay(popover.iso)}`}
          className="fixed z-[1000] flex flex-col overflow-hidden rounded-lg border border-gray-200 bg-white text-gray-800 shadow-xl"
          style={{ left: popover.left, top: popover.top, bottom: popover.bottom, width: popover.width, maxHeight: popover.maxHeight }}
        >
          <div className="flex shrink-0 items-center justify-between gap-2 border-b bg-gray-50 px-3 py-2">
            <span className="text-sm font-semibold capitalize">{formatDay(popover.iso)}</span>
            <button type="button" onClick={() => setPopover(null)} aria-label="Chiudi" className="rounded p-0.5 text-gray-500 hover:bg-gray-100">
              <X size={16} />
            </button>
          </div>
          <div className="min-h-0 overflow-y-auto">
            {!popoverInfo?.items?.length ? (
              <p className="px-3 py-3 text-sm text-gray-500">{fonte.vuoto}</p>
            ) : (
              <ul className="divide-y">
                {popoverInfo.items.map(item => (
                  <li key={item._id} className="space-y-1 px-3 py-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-mono text-xs font-semibold">{item.codice}</span>
                      {item.gravita && <span className={`rounded px-1.5 py-0.5 text-[11px] font-medium ${gravitaClass(item.gravita)}`}>{item.gravita}</span>}
                      {item.stato && <span className="rounded bg-gray-100 px-1.5 py-0.5 text-[11px] text-gray-700">{item.stato}</span>}
                      {item.ora_evento && <span className="ml-auto text-[11px] text-gray-500">{item.ora_evento}</span>}
                    </div>
                    <p className="text-xs font-medium">{item.categoria || 'Da classificare'}</p>
                    {(item.reparto || item.linea) && (
                      <p className="text-xs text-gray-500">{[item.reparto, item.linea].filter(Boolean).join(' · ')}</p>
                    )}
                    {item.descrizione && <p className="break-words text-xs text-gray-600">{item.descrizione}</p>}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>,
        document.body
      )}
    </section>
  )
}
