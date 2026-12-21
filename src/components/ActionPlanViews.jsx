import { Link } from 'react-router-dom'
import { useState, useEffect } from 'react'
import UserInitials from './UserInitials'

export function isAPLocked(ap, statiConfig = []) {
  if (!ap) return false
  if (ap.is_cancelled) return true
  const statoCorrente = statiConfig.find(s => s.label === ap.stato)
  if (statoCorrente?.is_terminal) return true
  if (['Done', 'Chiuso', 'Cancelled'].includes(ap.stato)) return true
  return false
}

function Avatar({ name }) {
  return <UserInitials name={name} />
}

export function getActionPlanOrigin(ap) {
  if (['kaizen', 'major_kaizen', 'major-kaizen'].includes(ap.parent_type)) return 'kaizen'
  if (['dashboard', 'meeting'].includes(ap.parent_type)) return 'dashboard'
  if (['pillar', 'pilastro'].includes(ap.parent_type)) return 'pillar'
  if (ap.parent_type === 'segnalazione') return 'segnalazione'
  return !ap.parent_type || ap.parent_type === 'standalone' ? 'manuale' : 'other'
}

export function isActionPlanOverdue(ap, states = []) {
  if (isAPLocked(ap, states) || ['Annullato', 'Completed', 'Closed'].includes(ap.stato) || !ap.data_scadenza) return false
  const due = new Date(ap.data_scadenza)
  const today = new Date()
  due.setHours(0, 0, 0, 0)
  today.setHours(0, 0, 0, 0)
  return due < today
}

function deadlineText(ap, states = [], today = new Date()) {
  if (isAPLocked(ap, states) || ['Annullato', 'Completed', 'Closed'].includes(ap.stato) || !ap.data_scadenza) return null
  const due = new Date(ap.data_scadenza)
  if (Number.isNaN(due.getTime())) return null
  const day = date => Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000
  const days = day(due) - day(today)
  const count = Math.abs(days)
  return {
    label: days === 0 ? 'Oggi' : `${days < 0 ? 'Da' : 'Tra'} ${count} ${count === 1 ? 'giorno' : 'giorni'}`,
    date: due.toLocaleDateString('it-IT'),
    color: days < 0 ? 'text-red-600 font-semibold' : days === 0 ? 'text-gray-800 font-semibold' : 'text-gray-700',
  }
}

const STEERING_PATH = '/pillars?vista=steering&sezione=riunioni&riunione='

function steeringOrigin(ap) {
  const origine = ap.origine
  return origine && origine.tipo === 'steering' && origine.id ? origine : null
}

function steeringText(origine) {
  const date = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(origine.data || ''))
  return date ? `Steering ${date[3]}/${date[2]}/${date[1]}` : 'Steering'
}

function collegatoInfo(ap) {
  const origin = getActionPlanOrigin(ap)
  const label = String(ap.parent_label || '').trim()
  const codeMatch = label.match(/\b[A-Z][A-Z0-9]*-\d+\b/i)
  const code = ap.parent_numero || ap.parent_code || (codeMatch ? codeMatch.at(0) : '') || (label && !/\s/.test(label) ? label : '')
  const text = origin === 'dashboard' ? (label || code) : code
  const steering = steeringOrigin(ap)
  if (steering && (origin === 'pillar' || origin === 'manuale')) {
    return { origin: 'steering', label: steering.label || 'Steering', text: steeringText(steering), steering }
  }
  return { origin, label, text }
}

function CollegatoBadge({ ap }) {
  const labels = { kaizen: 'Kaizen', dashboard: 'Meeting', pillar: 'Pilastro', segnalazione: 'Segnalazione', manuale: 'Non collegato', other: 'Altro' }
  const paths = { kaizen: '/kaizen/', dashboard: '/dashboard/', pillar: '/pillars/', segnalazione: '/segnalazioni?open=' }
  const { origin, label, text, steering } = collegatoInfo(ap)
  if (steering) {
    return (
      <Link to={`${STEERING_PATH}${encodeURIComponent(steering.id)}`} title={label} aria-label={`Apri la riunione ${label}`} onClick={event => event.stopPropagation()} className="hover:underline">
        <span className="inline-block max-w-full truncate align-bottom bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full text-xs whitespace-nowrap">{text}</span>
      </Link>
    )
  }
  const path = ['major_kaizen', 'major-kaizen'].includes(ap.parent_type) ? '/major-kaizen/' : Reflect.get(paths, origin)
  const originLabel = Reflect.get(labels, origin)
  const content = text
    ? <span className="inline-block max-w-full truncate align-bottom bg-stone-100 text-stone-700 px-2 py-0.5 rounded-full text-xs whitespace-nowrap">{text}</span>
    : <span className="text-xs text-gray-500" aria-label="Non collegato">—</span>
  return path && ap.parent_id && text
    ? <Link to={`${path}${encodeURIComponent(ap.parent_id)}`} title={label || originLabel} aria-label={`Apri ${originLabel} ${text}`} onClick={event => event.stopPropagation()} className="hover:underline">{content}</Link>
    : content
}

function getStatoStyle(stato, statiConfig = []) {
  const cfg = statiConfig.find(s => s.label === stato)
  if (cfg?.color) {
    const hex = cfg.color
    return {
      className: 'border font-medium',
      style: {
        backgroundColor: hex + '20',
        color: hex,
        borderColor: hex + '60',
      },
    }
  }
  const defaultMap = {
    'Da Valutare': 'bg-gray-100 text-gray-700 border-gray-300',
    'Da valutare': 'bg-gray-100 text-gray-700 border-gray-300',
    Aperto: 'bg-blue-100 text-blue-700 border-blue-300',
    'In Corso': 'bg-indigo-100 text-indigo-700 border-indigo-300',
    'In corso': 'bg-indigo-100 text-indigo-700 border-indigo-300',
    'In Verifica': 'bg-purple-100 text-purple-700 border-purple-300',
    'In verifica': 'bg-purple-100 text-purple-700 border-purple-300',
    Done: 'bg-green-100 text-green-700 border-green-300',
    Chiuso: 'bg-green-100 text-green-700 border-green-300',
    Cancelled: 'bg-gray-100 text-gray-500 border-gray-300',
    Annullato: 'bg-gray-100 text-gray-500 border-gray-300',
  }
  return {
    className: Reflect.get(defaultMap, stato) || 'bg-gray-100 text-gray-700 border-gray-300',
    style: {},
  }
}

const AP_COLUMN_STORAGE_KEY = 'lpw_ap_column_widths_v1'
const AP_SORT_STORAGE_KEY = 'lpw_ap_sort_v1'
const AP_COLUMN_MAX = 640
const AP_TITLE_MIN = 220
const AP_COLUMNS = {
  numero: { width: 96, min: 60 },
  titolo: { width: 520, min: 160, max: 1400 },
  responsabile: { width: 200, min: 110 },
  stato: { width: 140, min: 90 },
  scadenza: { width: 130, min: 90 },
  step: { width: 220, min: 120 },
  collegato: { width: 150, min: 90 },
}
const SORTABLE = ['numero', 'titolo', 'responsabile', 'stato', 'scadenza', 'step', 'collegato']

function readColumnWidths() {
  try {
    const saved = JSON.parse(window.localStorage.getItem(AP_COLUMN_STORAGE_KEY) || '{}')
    return saved && typeof saved === 'object' ? saved : {}
  } catch (err) {
    return {}
  }
}

function useColumnWidths() {
  const [widths, setWidths] = useState(readColumnWidths)
  useEffect(() => {
    try {
      window.localStorage.setItem(AP_COLUMN_STORAGE_KEY, JSON.stringify(widths))
    } catch (err) {
      void err
    }
  }, [widths])
  const maxOf = key => Reflect.get(AP_COLUMNS, key).max || AP_COLUMN_MAX
  const savedOf = key => {
    const cfg = Reflect.get(AP_COLUMNS, key)
    const saved = Number(Reflect.get(widths, key))
    return saved >= cfg.min ? Math.min(saved, maxOf(key)) : null
  }
  const widthOf = key => savedOf(key) ?? Reflect.get(AP_COLUMNS, key).width
  const isCustom = key => savedOf(key) !== null
  const baseOf = (key, measured) => (!isCustom(key) && Number(measured) > 0 ? Number(measured) : widthOf(key))
  const setWidth = (key, value) => {
    const cfg = Reflect.get(AP_COLUMNS, key)
    const clamped = Math.round(Math.min(maxOf(key), Math.max(cfg.min, value)))
    setWidths(prev => {
      const next = { ...prev }
      Reflect.set(next, key, clamped)
      return next
    })
  }
  const resetWidth = key => {
    setWidths(prev => {
      const next = { ...prev }
      Reflect.deleteProperty(next, key)
      return next
    })
  }
  const stepWidth = (key, delta, measured) => setWidth(key, baseOf(key, measured) + delta)
  const startResize = (key, event, measured) => {
    event.preventDefault()
    event.stopPropagation()
    const startX = event.clientX
    const startWidth = baseOf(key, measured)
    const onMove = moveEvent => setWidth(key, startWidth + moveEvent.clientX - startX)
    const onUp = () => {
      window.removeEventListener('mousemove', onMove)
      window.removeEventListener('mouseup', onUp)
      document.body.style.cursor = ''
      document.body.style.userSelect = ''
    }
    document.body.style.cursor = 'col-resize'
    document.body.style.userSelect = 'none'
    window.addEventListener('mousemove', onMove)
    window.addEventListener('mouseup', onUp)
  }
  return { widthOf, isCustom, startResize, resetWidth, stepWidth }
}

function readSort() {
  try {
    const saved = JSON.parse(window.localStorage.getItem(AP_SORT_STORAGE_KEY) || 'null')
    if (saved && SORTABLE.includes(saved.key) && (saved.dir === 'asc' || saved.dir === 'desc')) return saved
    return null
  } catch (err) {
    return null
  }
}

function useSort() {
  const [sort, setSort] = useState(readSort)
  useEffect(() => {
    try {
      if (sort) window.localStorage.setItem(AP_SORT_STORAGE_KEY, JSON.stringify(sort))
      else window.localStorage.removeItem(AP_SORT_STORAGE_KEY)
    } catch (err) {
      void err
    }
  }, [sort])
  const toggle = key => {
    setSort(prev => {
      if (!prev || prev.key !== key) return { key, dir: 'asc' }
      if (prev.dir === 'asc') return { key, dir: 'desc' }
      return null
    })
  }
  return { sort, toggle }
}

const collator = new Intl.Collator('it', { numeric: true, sensitivity: 'base' })

function sortValue(ap, key, statiConfig, gantSteps) {
  if (key === 'numero') return ap.numero || ''
  if (key === 'titolo') return ap.titolo || ''
  if (key === 'responsabile') return ap.responsabile || ''
  if (key === 'stato') {
    const index = statiConfig.findIndex(s => s.label === ap.stato)
    return index >= 0 ? index : ap.stato ? 1000 : null
  }
  if (key === 'scadenza') {
    const time = Date.parse(ap.data_scadenza)
    return Number.isFinite(time) ? time : null
  }
  if (key === 'step') {
    const step = gantSteps.find(s => s.id === ap.gant_step_id)
    return step ? Number(step.num) || 0 : null
  }
  if (key === 'collegato') return collegatoInfo(ap).text || ''
  return ''
}

function sortPlans(plans, sort, statiConfig, gantSteps) {
  if (!sort) return plans
  const factor = sort.dir === 'desc' ? -1 : 1
  return [...plans].sort((a, b) => {
    const va = sortValue(a, sort.key, statiConfig, gantSteps)
    const vb = sortValue(b, sort.key, statiConfig, gantSteps)
    const emptyA = va === null || va === ''
    const emptyB = vb === null || vb === ''
    if (emptyA && emptyB) return 0
    if (emptyA) return 1
    if (emptyB) return -1
    if (sort.key === 'stato' && va === vb && va === 1000) return factor * collator.compare(a.stato || '', b.stato || '')
    if (typeof va === 'number' && typeof vb === 'number') return factor * (va - vb)
    return factor * collator.compare(String(va), String(vb))
  })
}

function ResizeHandle({ label, onStart, onReset, onStep }) {
  const measure = event => event.currentTarget.parentElement.getBoundingClientRect().width
  return (
    <span
      role="separator"
      aria-orientation="vertical"
      aria-label={`Larghezza colonna ${label}`}
      tabIndex={0}
      title="Trascina per cambiare la larghezza (doppio clic per ripristinare)"
      onMouseDown={event => onStart(event, measure(event))}
      onDoubleClick={event => { event.stopPropagation(); onReset() }}
      onClick={event => event.stopPropagation()}
      onKeyDown={event => {
        if (event.key === 'ArrowLeft') { event.preventDefault(); onStep(-16, measure(event)) }
        if (event.key === 'ArrowRight') { event.preventDefault(); onStep(16, measure(event)) }
      }}
      className="absolute right-0 top-0 bottom-0 w-2 cursor-col-resize hover:bg-gold/60 focus-visible:bg-gold/60 outline-none"
    />
  )
}

function SortButton({ label, active, dir, onToggle }) {
  const ariaSort = active ? (dir === 'asc' ? 'crescente' : 'decrescente') : 'non ordinata'
  return (
    <button
      type="button"
      onClick={onToggle}
      title="Clicca per ordinare"
      aria-label={`Ordina per ${label === '#' ? 'numero' : label}, attualmente ${ariaSort}`}
      className={`flex w-full min-w-0 items-center gap-1 text-left uppercase rounded focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${active ? 'text-gray-800' : 'hover:text-gray-800'}`}
    >
      <span className="truncate">{label}</span>
      <span aria-hidden="true" className={`shrink-0 text-[10px] leading-none ${active ? 'text-primary' : 'text-gray-300'}`}>
        {active ? (dir === 'asc' ? '▲' : '▼') : '↕'}
      </span>
    </button>
  )
}

export function ActionPlanViewSwitch({ value, onChange, showCalendar = true }) {
  const options = showCalendar ? ['list', 'calendar'] : ['list']
  const optionLabels = { list: 'Lista', calendar: 'Calendario' }
  if (options.length < 2) return null
  return (
    <div className="inline-flex border border-warm-border rounded-lg overflow-hidden bg-surface" role="group" aria-label="Vista">
      {options.map(id => (
        <button
          key={id}
          type="button"
          aria-pressed={value === id}
          onClick={() => onChange(id)}
          className={`px-3 py-1.5 text-xs font-medium ${value === id ? 'bg-primary text-white' : 'bg-surface text-gray-600 hover:bg-background'}`}
        >
          {Reflect.get(optionLabels, id)}
        </button>
      ))}
    </div>
  )
}

export default function ActionPlanViews({
  plans = [],
  statiConfig = [],
  onSelectAP,
  onEditAP,
  onDeleteAP,
  onUnlinkAP,
  onChangeStato,
  onChangeStepGant,
  gantSteps = [],
  unlinkLabel = 'Scollega',
  showCollegato = true,
  showStepGant = false,
  showCalendar = true,
  defaultView = 'list',
  compact = false,
  readOnly = false,
  emptyMessage = 'Nessun Action Plan',
  emptyAction = null,
  viewMode: controlledView,
  onViewModeChange,
  hideViewSwitch = false,
}) {
  const viewState = useState(defaultView)
  const internalView = viewState.at(0)
  const setInternalView = viewState.at(1)
  const requestedView = controlledView || internalView
  const viewMode = requestedView === 'calendar' && showCalendar ? 'calendar' : 'list'
  const setViewMode = onViewModeChange || setInternalView

  if (plans.length === 0) {
    return (
      <div className="py-8 text-center">
        {emptyMessage && <p className="text-sm text-gray-500 mb-2">{emptyMessage}</p>}
        {emptyAction && (
          <button onClick={emptyAction.onClick} className="text-primary hover:underline text-sm">
            {emptyAction.label}
          </button>
        )}
      </div>
    )
  }

  return (
    <div className="space-y-3">
      {showCalendar && !hideViewSwitch && (
        <div className="flex justify-end">
          <ActionPlanViewSwitch value={viewMode} onChange={setViewMode} />
        </div>
      )}
      {viewMode === 'list' && (
        <ListView
          plans={plans}
          statiConfig={statiConfig}
          gantSteps={gantSteps}
          onSelectAP={onSelectAP}
          onEditAP={onEditAP}
          onDeleteAP={onDeleteAP}
          onUnlinkAP={onUnlinkAP}
          onChangeStato={onChangeStato}
          onChangeStepGant={onChangeStepGant}
          unlinkLabel={unlinkLabel}
          showCollegato={showCollegato}
          showStepGant={showStepGant}
          compact={compact}
          readOnly={readOnly}
        />
      )}
      {viewMode === 'calendar' && (
        <CalendarView
          plans={plans}
          onSelectAP={onSelectAP}
        />
      )}
    </div>
  )
}

function ListView({
  plans, statiConfig, gantSteps, onSelectAP, onEditAP, onDeleteAP, onUnlinkAP,
  onChangeStato, onChangeStepGant, unlinkLabel, showCollegato, showStepGant, compact, readOnly,
}) {
  const { widthOf, isCustom, startResize, resetWidth, stepWidth } = useColumnWidths()
  const { sort, toggle } = useSort()
  const sortedPlans = sortPlans(plans, sort, statiConfig, gantSteps)
  let fixedTotal = widthOf('numero') + widthOf('responsabile') + widthOf('stato') + widthOf('scadenza')
  if (showStepGant) fixedTotal += widthOf('step')
  if (showCollegato) fixedTotal += widthOf('collegato')
  const titleCustom = isCustom('titolo')

  const ariaSortOf = key => (sort?.key === key ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none')

  const headCell = (key, label) => (
    <th key={key} aria-sort={ariaSortOf(key)} className="relative px-3 py-2 text-left" style={key === 'titolo' && !titleCustom ? undefined : { width: widthOf(key) }}>
      <SortButton label={label} active={sort?.key === key} dir={sort?.dir} onToggle={() => toggle(key)} />
      <ResizeHandle
        label={label}
        onStart={(event, measured) => startResize(key, event, measured)}
        onReset={() => resetWidth(key)}
        onStep={(delta, measured) => stepWidth(key, delta, measured)}
      />
    </th>
  )

  return (
    <div className={`lpw-card overflow-x-auto ${readOnly ? 'ap-home-readonly' : ''}`}>
      <table className="w-full table-fixed text-sm" style={{ minWidth: fixedTotal + (titleCustom ? widthOf('titolo') : AP_TITLE_MIN) }}>
        <thead className="bg-background/70 border-b border-warm-border text-xs uppercase text-gray-500">
          <tr>
            {headCell('numero', '#')}
            {headCell('titolo', 'Titolo')}
            {headCell('responsabile', 'Responsabile')}
            {headCell('stato', 'Stato')}
            {headCell('scadenza', 'Scadenza')}
            {showStepGant && headCell('step', 'Step Gant')}
            {showCollegato && headCell('collegato', 'Collegato a')}
            {titleCustom && <th aria-hidden="true" className="p-0" />}
          </tr>
        </thead>
        <tbody>
          {sortedPlans.map(ap => {
            const deadline = deadlineText(ap, statiConfig)
            const isCancelled = ap.is_cancelled
            const locked = isAPLocked(ap, statiConfig)
            const statoStyle = getStatoStyle(ap.stato, statiConfig)
            return (
              <tr
                key={ap._id}
                className={`group align-top border-b border-warm-border last:border-b-0 hover:bg-background/60 ${onSelectAP ? 'cursor-pointer' : ''} ${isCancelled ? 'opacity-60' : ''}`}
                onClick={() => onSelectAP?.(ap)}
              >
                <td data-label="#" className="px-3 py-2 font-mono text-primary text-xs font-bold group-hover:underline truncate">{ap.numero}</td>
                <td data-label="Titolo" className="px-3 py-2 min-w-0">
                  <button type="button" title={ap.titolo} className="block w-full whitespace-normal break-words font-medium text-left hover:text-primary" onClick={event => { event.stopPropagation(); onSelectAP?.(ap) }}>{ap.titolo}</button>
                </td>
                <td data-label="Responsabile" className="px-3 py-2 overflow-hidden">
                  <Avatar name={ap.responsabile} />
                </td>
                <td data-label="Stato" className="px-3 py-2 overflow-hidden">
                  <span className={`inline-block max-w-full truncate align-bottom text-xs px-2.5 py-0.5 rounded-full whitespace-nowrap ${statoStyle.className}`} style={statoStyle.style} title={ap.stato || 'Non definito'}>{ap.stato || 'Non definito'}</span>
                </td>
                <td data-label="Scadenza" className="px-3 py-2 text-xs overflow-hidden">
                  {deadline ? (
                    <span className={`block truncate whitespace-nowrap ${deadline.color}`} title={`Scadenza: ${deadline.date}`}>
                      {deadline.label}
                    </span>
                  ) : '—'}
                </td>
                {showStepGant && (
                  <td data-label="Step Gant" className="px-3 py-2" onClick={(e) => e.stopPropagation()}>
                    <select
                      value={ap.gant_step_id || ''}
                      onChange={(e) => onChangeStepGant?.(ap, e.target.value)}
                      disabled={locked}
                      className={`text-xs px-2 py-1 rounded border w-full ${
                        ap.gant_step_id
                          ? 'bg-blue-50 text-blue-700 border-blue-200'
                          : 'bg-white text-gray-500 border-gray-200'
                      } ${locked ? 'opacity-50 cursor-not-allowed' : ''}`}
                    >
                      <option value="">— Nessuno step —</option>
                      {gantSteps.map(s => (
                        <option key={s.id} value={s.id}>Step {s.num}: {s.label}</option>
                      ))}
                    </select>
                  </td>
                )}
                {showCollegato && (
                  <td data-label="Collegato a" className="px-3 py-2 text-xs overflow-hidden">
                    <CollegatoBadge ap={ap} />
                  </td>
                )}
                {titleCustom && <td aria-hidden="true" className="p-0" />}
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

function CalendarView({ plans, onSelectAP }) {
  const oggi = new Date()
  oggi.setHours(0, 0, 0, 0)
  const apsAttivi = plans.filter(p => !p.is_cancelled && p.stato !== 'Done' && p.stato !== 'Chiuso')
  const scaduti = []
  const oggiAPs = []
  const prossimeAPs = []
  const senzaScadenza = []
  apsAttivi.forEach(ap => {
    if (!ap.data_scadenza) {
      senzaScadenza.push(ap)
      return
    }
    const scadenza = new Date(ap.data_scadenza)
    scadenza.setHours(0, 0, 0, 0)
    if (scadenza < oggi) {
      scaduti.push(ap)
    } else if (scadenza.getTime() === oggi.getTime()) {
      oggiAPs.push(ap)
    } else if (Number.isNaN(scadenza.getTime())) {
      senzaScadenza.push(ap)
    } else {
      prossimeAPs.push(ap)
    }
  })
  const sortByDate = (a, b) => {
    if (!a.data_scadenza) return 1
    if (!b.data_scadenza) return -1
    return new Date(a.data_scadenza) - new Date(b.data_scadenza)
  }
  scaduti.sort(sortByDate)
  oggiAPs.sort(sortByDate)
  prossimeAPs.sort(sortByDate)
  const colonne = [
    { id: 'scaduti', label: 'Scaduti', headerBg: 'bg-red-100', headerText: 'text-red-700', border: 'border-red-300', plans: scaduti },
    { id: 'oggi', label: 'Oggi', headerBg: 'bg-yellow-100', headerText: 'text-yellow-800', border: 'border-yellow-300', plans: oggiAPs },
    { id: 'prossime', label: 'Prossimi', headerBg: 'bg-gray-100', headerText: 'text-gray-700', border: 'border-gray-200', plans: prossimeAPs },
  ]
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {colonne.map(col => (
          <div key={col.id} className={`rounded-lg border ${col.border} bg-white flex flex-col`}>
            <div className={`${col.headerBg} ${col.headerText} px-3 py-2 rounded-t-md font-semibold text-sm flex justify-between items-center`}>
              <span>{col.label}</span>
              <span className="bg-white bg-opacity-70 px-2 py-0.5 rounded-full text-xs font-bold">{col.plans.length}</span>
            </div>
            <div className="flex-1 p-2 space-y-2 overflow-y-auto" style={{ minHeight: '300px', maxHeight: '70vh' }}>
              {col.plans.map(ap => <CalendarCard key={ap._id} ap={ap} onClick={() => onSelectAP?.(ap)} />)}
            </div>
          </div>
        ))}
      </div>
      {senzaScadenza.length > 0 && (
        <div className="bg-gray-50 border-2 border-gray-200 rounded-lg p-4">
          <div className="flex items-center gap-2 mb-3">
            <h3 className="font-bold text-gray-700">Senza scadenza</h3>
            <span className="text-xs bg-white px-2 py-0.5 rounded-full font-bold text-gray-700">{senzaScadenza.length}</span>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2">
            {senzaScadenza.map(ap => (
              <CalendarCard key={ap._id} ap={ap} onClick={() => onSelectAP?.(ap)} compact />
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

function CalendarCard({ ap, onClick, compact }) {
  const deadline = deadlineText(ap)
  return (
    <div
      onClick={onClick}
      className={`bg-white rounded-md p-3 shadow-sm border cursor-pointer hover:shadow-md transition-all ${compact ? 'opacity-80 hover:opacity-100' : ''}`}
    >
      <div className="flex justify-between items-start mb-1">
        <span className="font-mono text-xs text-primary font-bold">{ap.numero}</span>
      </div>
      <div className="font-medium text-sm mb-2 line-clamp-2 break-words" title={ap.titolo}>{ap.titolo}</div>
      {ap.tipo && <div className="text-xs text-gray-600 mb-2 truncate" title={ap.tipo}>{ap.tipo}</div>}
      {ap.responsabile && (
        <div className="pt-2 border-t mt-2 text-xs text-gray-700 truncate" title={ap.responsabile}>{ap.responsabile}</div>
      )}
      {deadline && (
        <div className="mt-2 pt-2 border-t flex items-center justify-end gap-2 text-xs">
          <span className={`whitespace-nowrap ${deadline.color}`}>{deadline.label}</span>
        </div>
      )}
    </div>
  )
}
