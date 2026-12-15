import { useState, useEffect, useLayoutEffect, useRef } from 'react'
import api from '../../services/api'
import { Plus, Trash2, ChevronUp, ChevronDown, Eraser } from 'lucide-react'
import { MilestoneMarkers, ActivityInspector, withDeadlines, columnForDate } from './MajorPlanMilestones'

const STRIPE_COLORS = ['#ffffff', '#eef2f7']
const stripeColor = index => STRIPE_COLORS[index % 2]
const STICKY_SHADOW = { boxShadow: '3px 0 4px -2px rgba(0, 0, 0, 0.18)' }

const ROW_TYPES = [
  { id: 'planned', label: 'Pianificato', color: '#2563eb' },
  { id: 'completed', label: 'Completato', color: '#10b981' },
]

// Granularità configurabile dall'utente
const GRANULARITIES = [
  { id: 'day', label: 'Giorno' },
  { id: 'week', label: 'Settimana' },
  { id: 'month', label: 'Mese' },
  { id: 'quarter', label: 'Trimestre' },
]

const MAX_DURATION = { day: 366, week: 104, month: 60, quarter: 40 }

const LABEL_WIDTH_KEY = 'lpw_masterplan_label_width'
const LABEL_DEFAULT = 320
const LABEL_MIN = 200
const LABEL_MAX = 640

function getDefaultGantData() {
  const currentYear = new Date().getFullYear()
  const today = new Date().toISOString().slice(0, 10)

  return {
    steps: [
      { id: 's1', num: 1, label: 'Analisi del problema' },
      { id: 's2', num: 2, label: 'Implementazione contromisure' },
      { id: 's3', num: 3, label: 'Verifica e validazione' },
      { id: 's4', num: 4, label: 'Standardizzazione' },
    ],
    cells: {},
    start_year: currentYear,
    end_year: currentYear,
    start_date: today,
    duration_count: 12,
    granularity: 'month',
  }
}

// Genera le colonne in base alla granularità
function getWeekNumber(date) {
  const value = new Date(Date.UTC(
    date.getFullYear(),
    date.getMonth(),
    date.getDate()
  ))

  const dayNumber = value.getUTCDay() || 7
  value.setUTCDate(value.getUTCDate() + 4 - dayNumber)

  const yearStart = new Date(Date.UTC(value.getUTCFullYear(), 0, 1))

  return Math.ceil((((value - yearStart) / 86400000) + 1) / 7)
}

function buildColumns(granularity, startDateValue, durationCount) {
  const cols = []

  const monthLabels = [
    'Gen', 'Feb', 'Mar', 'Apr', 'Mag', 'Giu',
    'Lug', 'Ago', 'Set', 'Ott', 'Nov', 'Dic'
  ]

  const startDate = startDateValue
    ? new Date(`${startDateValue}T12:00:00`)
    : new Date()

  const count = Math.max(1, parseInt(durationCount) || 1)

  for (let index = 0; index < count; index++) {
    const date = new Date(startDate)

    if (granularity === 'day') {
      date.setDate(startDate.getDate() + index)

      cols.push({
        year: date.getFullYear(),
        period: date.toISOString().slice(0, 10),
        label: `${String(date.getDate()).padStart(2, '0')}/${String(date.getMonth() + 1).padStart(2, '0')}`,
        group: String(date.getFullYear()),
        fullDate: date.toISOString().slice(0, 10),
      })
    }

    if (granularity === 'week') {
      date.setDate(startDate.getDate() + (index * 7))

      cols.push({
        year: date.getFullYear(),
        period: `${date.getFullYear()}-W${getWeekNumber(date)}`,
        label: `W${getWeekNumber(date)}`,
        group: String(date.getFullYear()),
        fullDate: date.toISOString().slice(0, 10),
      })
    }

    if (granularity === 'month') {
      date.setMonth(startDate.getMonth() + index)

      cols.push({
        year: date.getFullYear(),
        period: `${date.getFullYear()}-${date.getMonth() + 1}`,
        label: monthLabels[date.getMonth()],
        group: String(date.getFullYear()),
        fullDate: date.toISOString().slice(0, 10),
      })
    }

    if (granularity === 'quarter') {
      date.setMonth(startDate.getMonth() + (index * 3))

      cols.push({
        year: date.getFullYear(),
        period: `${date.getFullYear()}-Q${Math.floor(date.getMonth() / 3) + 1}`,
        label: `Q${Math.floor(date.getMonth() / 3) + 1}`,
        group: String(date.getFullYear()),
        fullDate: date.toISOString().slice(0, 10),
      })
    }
  }

  return cols
}

// Raggruppa le colonne per anno (per il sub-header)
function groupColsByYear(columns) {
  const groups = {}

  columns.forEach(c => {
    if (!groups[c.group]) groups[c.group] = 0
    groups[c.group]++
  })

  return Object.entries(groups).map(([year, count]) => ({ year, count }))
}

/**
 * KaizenGantMasterPlan — Gant configurabile (settimana/mese/trimestre)
 */
export default function KaizenGantMasterPlan({ title = '', stepsLabel = 'Step macro', quartersOnly = false, lockable = true, canModify: canModifyProp = true, kaizen, onSaved, value, onChange, activities = null, onOpenActivityPhase, onRefreshActivities, activitiesLoading = false, activitiesError = '' }) {
  const isControlled = typeof onChange === 'function'
  const savedGant = isControlled ? (value || null) : (kaizen?.gant_master_plan || null)
  const [data, setData] = useState(savedGant || getDefaultGantData())
  const [editingStepId, setEditingStepId] = useState(null)
  const [editMode, setEditMode] = useState(false)
  const kaizenChiuso = kaizen?.stato === 'Chiuso' || kaizen?.stato === 'Cancelled'
  const canModify = canModifyProp && !kaizenChiuso
  const canEdit = !lockable || (canModify && editMode)
  const [saving, setSaving] = useState(false)
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false)
  const [lastSaved, setLastSaved] = useState(null)
  const [dragState, setDragState] = useState(null)
  const [selectedActivityIds, setSelectedActivityIds] = useState(null)
  const [saveError, setSaveError] = useState('')
  const [durationDraft, setDurationDraft] = useState(null)
  const [labelWidth, setLabelWidth] = useState(() => {
    try {
      const saved = parseInt(window.localStorage.getItem(LABEL_WIDTH_KEY), 10)
      if (saved >= LABEL_MIN && saved <= LABEL_MAX) return saved
    } catch (err) { /* storage non disponibile */ }
    return LABEL_DEFAULT
  })
  const saveInFlight = useRef(false)
  const gridScrollRef = useRef(null)
  const [gridWidth, setGridWidth] = useState(0)
  const saveQueued = useRef(false)
  const dataRef = useRef(data)

  useLayoutEffect(() => {
    const element = gridScrollRef.current
    if (!element) return undefined

    const measure = () => setGridWidth(element.clientWidth)
    measure()

    if (typeof ResizeObserver !== 'function') return undefined

    const observer = new ResizeObserver(measure)
    observer.observe(element)

    return () => observer.disconnect()
  }, [])

  useEffect(() => { dataRef.current = data }, [data])

  useEffect(() => {
    try { window.localStorage.setItem(LABEL_WIDTH_KEY, String(labelWidth)) } catch (err) { /* storage non disponibile */ }
  }, [labelWidth])

  function clampLabelWidth(value) {
    return Math.min(LABEL_MAX, Math.max(LABEL_MIN, value))
  }

  function startLabelResize(event) {
    event.preventDefault()
    event.stopPropagation()
    const startX = event.clientX
    const startWidth = labelWidth
    const onMove = moveEvent => setLabelWidth(clampLabelWidth(startWidth + moveEvent.clientX - startX))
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

  function onLabelResizeKey(event) {
    if (event.key === 'ArrowLeft') { event.preventDefault(); setLabelWidth(width => clampLabelWidth(width - 16)) }
    if (event.key === 'ArrowRight') { event.preventDefault(); setLabelWidth(width => clampLabelWidth(width + 16)) }
  }

  useEffect(() => {
    const handleMouseUp = () => {
      if (dragState) {
        finishDrag()
      }
    }

    window.addEventListener('mouseup', handleMouseUp)

    return () => {
      window.removeEventListener('mouseup', handleMouseUp)
    }
  }, [dragState])

  async function doSave(silent = false) {
    if (saveInFlight.current) { saveQueued.current = true; return false }
    saveInFlight.current = true
    let salvato = false
    const snapshot = dataRef.current
    if (!silent) setSaving(true)
    setSaveError('')
    try {
      if (isControlled) {
        const result = await onChange(snapshot)
        if (result === false) throw new Error('Salvataggio rifiutato')
      } else {
        await api.put(`/kaizens/${kaizen._id}`, { gant_master_plan: snapshot })
        onSaved?.()
      }
      if (!silent) {
        setLastSaved(new Date())
        setHasUnsavedChanges(dataRef.current !== snapshot)
      }
      salvato = true
    } catch (err) {
      setHasUnsavedChanges(true)
      setSaveError(typeof err.response?.data?.detail === 'string' ? err.response.data.detail : err.message || 'Salvataggio non riuscito')
    } finally {
      saveInFlight.current = false
      if (!silent) setSaving(false)
      if (saveQueued.current) { saveQueued.current = false; doSave(false) }
    }
    return salvato
  }

  async function finishEdit() {
    if (hasUnsavedChanges || saveError) {
      const ok = await doSave(false)
      if (!ok) return
    }
    setEditingStepId(null)
    setDragState(null)
    setEditMode(false)
  }

  // Auto-save debounced
  useEffect(() => {
    if (JSON.stringify(data) === JSON.stringify(savedGant || getDefaultGantData())) return
    setHasUnsavedChanges(true)
    const timer = setTimeout(() => doSave(false), 700)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data])

  // CRUD celle / steps
  function getCellValue(stepId, rowType, year, period) {
    const key = `${stepId}_${rowType}_${year}_${period}`

    if (Object.prototype.hasOwnProperty.call(data.cells, key)) {
      return data.cells[key] === true
    }

    const legacyKey = `${stepId}_${year}_${period}`
    const legacyValue = data.cells[legacyKey] || 0

    if (rowType === 'planned') {
      return legacyValue === 1 || legacyValue === 2
    }

    return legacyValue === 2
  }

  function toggleCell(stepId, rowType, year, period) {
    const key = `${stepId}_${rowType}_${year}_${period}`

    setData(prev => {
      const currentValue = getCellValue(stepId, rowType, year, period)
      const newCells = { ...prev.cells }

      Reflect.set(newCells, key, !currentValue)

      return { ...prev, cells: newCells }
    })
  }

  function getStepInterval(step, rowType) {
    const interval = step?.[rowType]

    if (interval?.start && interval?.end) {
      return interval
    }

    const activeColumns = columns.filter(col =>
      getCellValue(step.id, rowType, col.year, col.period)
    )

    if (activeColumns.length === 0) {
      return {
        start: null,
        end: null,
      }
    }

    return {
      start: activeColumns[0].fullDate,
      end: activeColumns[activeColumns.length - 1].fullDate,
    }
  }

  function updateStepInterval(stepId, rowType, start, end) {
    setData(prev => ({
      ...prev,
      steps: prev.steps.map(step => {
        if (step.id !== stepId) return step

        const updatedStep = { ...step }

        Reflect.set(updatedStep, rowType, {
          start,
          end,
        })

        return updatedStep
      }),
    }))
  }

  function clearStepInterval(stepId, rowType) {
    updateStepInterval(stepId, rowType, null, null)
  }

  function findColumnIndexByDate(date) {
    if (!date) return -1

    const exactIndex = columns.findIndex(column => column.fullDate === date)

    if (exactIndex >= 0) {
      return exactIndex
    }

    return columns.findIndex((column, index) => {
      const nextColumn = columns[index + 1]

      if (!nextColumn) {
        return date >= column.fullDate
      }

      return date >= column.fullDate && date < nextColumn.fullDate
    })
  }

  function startDrag(step, rowType, columnIndex, event) {
    event.preventDefault()
    if (!canEdit) return

    const interval = getStepInterval(step, rowType)
    const startIndex = findColumnIndexByDate(interval.start)
    const endIndex = findColumnIndexByDate(interval.end)
    const hasInterval = startIndex >= 0 && endIndex >= 0

    const mode =
      hasInterval &&
      columnIndex >= startIndex &&
      columnIndex <= endIndex
        ? 'move'
        : 'create'

    setDragState({
      stepId: step.id,
      rowType,
      mode,
      anchorIndex: columnIndex,
      currentIndex: columnIndex,
      originalStartIndex: hasInterval ? startIndex : columnIndex,
      originalEndIndex: hasInterval ? endIndex : columnIndex,
    })
  }

  function startResize(step, rowType, mode, event) {
    event.preventDefault()
    event.stopPropagation()
    if (!canEdit) return

    const interval = getStepInterval(step, rowType)
    const startIndex = findColumnIndexByDate(interval.start)
    const endIndex = findColumnIndexByDate(interval.end)

    if (startIndex < 0 || endIndex < 0) return

    setDragState({
      stepId: step.id,
      rowType,
      mode,
      anchorIndex: mode === 'resize-start' ? startIndex : endIndex,
      currentIndex: mode === 'resize-start' ? startIndex : endIndex,
      originalStartIndex: startIndex,
      originalEndIndex: endIndex,
    })
  }

  function updateDrag(stepId, rowType, columnIndex) {
    setDragState(prev => {
      if (!prev) return prev
      if (prev.stepId !== stepId) return prev
      if (prev.rowType !== rowType) return prev

      return {
        ...prev,
        currentIndex: columnIndex,
      }
    })
  }

  function getDragIndexes(state) {
    if (!state) {
      return {
        startIndex: -1,
        endIndex: -1,
      }
    }

    if (state.mode === 'create') {
      return {
        startIndex: Math.min(state.anchorIndex, state.currentIndex),
        endIndex: Math.max(state.anchorIndex, state.currentIndex),
      }
    }

    if (state.mode === 'resize-start') {
      return {
        startIndex: Math.min(state.currentIndex, state.originalEndIndex),
        endIndex: state.originalEndIndex,
      }
    }

    if (state.mode === 'resize-end') {
      return {
        startIndex: state.originalStartIndex,
        endIndex: Math.max(state.currentIndex, state.originalStartIndex),
      }
    }

    const offset = state.currentIndex - state.anchorIndex
    const originalLength = state.originalEndIndex - state.originalStartIndex

    let startIndex = state.originalStartIndex + offset
    let endIndex = startIndex + originalLength

    if (startIndex < 0) {
      startIndex = 0
      endIndex = originalLength
    }

    if (endIndex >= columns.length) {
      endIndex = columns.length - 1
      startIndex = Math.max(0, endIndex - originalLength)
    }

    return {
      startIndex,
      endIndex,
    }
  }

  function finishDrag() {
    setDragState(currentDrag => {
      if (!currentDrag) return null

      const indexes = getDragIndexes(currentDrag)
      const firstColumn = columns[indexes.startIndex]
      const lastColumn = columns[indexes.endIndex]

      if (firstColumn && lastColumn) {
        updateStepInterval(
          currentDrag.stepId,
          currentDrag.rowType,
          firstColumn.fullDate,
          lastColumn.fullDate
        )
      }

      return null
    })
  }

  function getDisplayInterval(step, rowType) {
    if (
      dragState &&
      dragState.stepId === step.id &&
      dragState.rowType === rowType
    ) {
      const indexes = getDragIndexes(dragState)

      return {
        start: columns[indexes.startIndex]?.fullDate || null,
        end: columns[indexes.endIndex]?.fullDate || null,
      }
    }

    return getStepInterval(step, rowType)
  }

  function isColumnInInterval(column, interval) {
    if (!interval?.start || !interval?.end) return false

    return (
      column.fullDate >= interval.start &&
      column.fullDate <= interval.end
    )
  }

  function isTodayColumn(columnIndex) {
    const column = columns[columnIndex]
    const nextColumn = columns[columnIndex + 1]

    if (!column) return false

    if (!nextColumn) {
      return today >= column.fullDate
    }

    return today >= column.fullDate && today < nextColumn.fullDate
  }

  function clearRow(stepId) {
    if (!canEdit) return
    if (!confirm('Pulire pianificato e completato di questa attività?')) return

    setData(prev => {
      const newCells = { ...prev.cells }

      Object.keys(newCells).forEach(key => {
        if (key.startsWith(`${stepId}_`)) {
          delete newCells[key]
        }
      })

      return {
        ...prev,
        cells: newCells,
        steps: prev.steps.map(step => {
          if (step.id !== stepId) return step

          return {
            ...step,
            planned: {
              start: null,
              end: null,
            },
            completed: {
              start: null,
              end: null,
            },
          }
        }),
      }
    })
  }

  function updateStepLabel(stepId, newLabel) {
    if (!canEdit) return
    setData(prev => ({
      ...prev,
      steps: prev.steps.map(s => s.id === stepId ? { ...s, label: newLabel } : s),
    }))
  }

  function addStep() {
    if (!canEdit) return
    const newId = `s${Date.now()}`
    const newNum = data.steps.length + 1

    setData(prev => ({
      ...prev,
      steps: [
        ...prev.steps,
        {
          id: newId,
          num: newNum,
          label: `Step ${newNum}`,
          planned: {
            start: null,
            end: null,
          },
          completed: {
            start: null,
            end: null,
          },
        },
      ],
    }))
  }

  function removeStep(stepId) {
    if (!canEdit) return
    if (!confirm('Eliminare questo step e tutte le sue celle?')) return
    setData(prev => {
      const newCells = { ...prev.cells }
      Object.keys(newCells).forEach(k => {
        if (k.startsWith(`${stepId}_`)) delete newCells[k]
      })
      const filteredSteps = prev.steps.filter(s => s.id !== stepId)
      const renumbered = filteredSteps.map((s, i) => ({ ...s, num: i + 1 }))
      return { ...prev, steps: renumbered, cells: newCells }
    })
  }

  function moveStep(stepId, direction) {
    if (!canEdit) return
    setData(prev => {
      const idx = prev.steps.findIndex(s => s.id === stepId)
      if (idx < 0) return prev
      const newIdx = direction === 'up' ? idx - 1 : idx + 1
      if (newIdx < 0 || newIdx >= prev.steps.length) return prev
      const newSteps = [...prev.steps]
      const tmp = newSteps[idx]
      newSteps[idx] = newSteps[newIdx]
      newSteps[newIdx] = tmp
      const renumbered = newSteps.map((s, i) => ({ ...s, num: i + 1 }))
      return { ...prev, steps: renumbered }
    })
  }

  function updateYearRange(field, value) {
    const v = parseInt(value) || 0
    if (v < 2000 || v > 2100) return
    setData(prev => ({ ...prev, [field]: v }))
  }

  function setYearRange(field, value) {
    if (!canEdit) return
    const year = parseInt(value, 10)
    if (!year || year < 2000 || year > 2100) return
    const currentStart = parseInt(startDate.slice(0, 4), 10)
    const currentEnd = columns.length ? columns[columns.length - 1].year : currentStart
    const nextStart = field === 'start' ? year : currentStart
    let nextEnd = field === 'end' ? year : currentEnd
    if (nextEnd < nextStart) nextEnd = nextStart
    const maxYears = Math.floor(MAX_DURATION.quarter / 4)
    if (nextEnd - nextStart + 1 > maxYears) nextEnd = nextStart + maxYears - 1
    setData(prev => ({
      ...prev,
      granularity: 'quarter',
      start_date: `${nextStart}-01-01`,
      start_year: nextStart,
      end_year: nextEnd,
      duration_count: (nextEnd - nextStart + 1) * 4,
    }))
  }

  function setGranularity(g) {
    if (!canEdit) return

    const defaultDuration = g === 'day'
      ? 30
      : g === 'week'
        ? 17
        : g === 'month'
          ? 12
          : 4

    setData(prev => ({
      ...prev,
      granularity: g,
      duration_count: defaultDuration,
    }))
  }

  function setStartDate(value) {
    if (!value || !canEdit) return

    const selectedDate = new Date(`${value}T12:00:00`)

    setData(prev => ({
      ...prev,
      start_date: value,
      start_year: selectedDate.getFullYear(),
    }))
  }

  function setDurationCount(value) {
    if (!canEdit) return
    setDurationDraft(value)
    const parsed = parseInt(value)

    if (isNaN(parsed) || parsed < 1) return

    const maximum = MAX_DURATION[granularity] || 60

    setData(prev => ({
      ...prev,
      duration_count: Math.min(Math.max(parsed, 1), maximum),
    }))
  }

  const granularity = quartersOnly ? 'quarter' : (data.granularity || 'month')
  const startDate = data.start_date || `${data.start_year || new Date().getFullYear()}-01-01`

  const durationCount = data.duration_count || (
    granularity === 'day'
      ? 30
      : granularity === 'week'
        ? 17
        : granularity === 'month'
          ? 12
          : 4
  )

  const columns = buildColumns(
    granularity,
    startDate,
    durationCount
  )

  const yearGroups = groupColsByYear(columns)

  const baseCellWidth = granularity === 'day'
    ? 42
    : granularity === 'week'
      ? 38
      : granularity === 'month'
        ? 54
        : 72

  const FIXED_COLUMNS_WIDTH = 48 + labelWidth
  const fittedCellWidth = columns.length && gridWidth > FIXED_COLUMNS_WIDTH
    ? Math.floor((gridWidth - FIXED_COLUMNS_WIDTH) / columns.length)
    : 0
  const CELL_WIDTH = Math.max(baseCellWidth, fittedCellWidth)
  const today = new Date().toISOString().slice(0, 10)
  const milestoneItems = withDeadlines(activities || [], data.activity_deadlines || {})
  const rowIds = new Set(data.steps.map(step => step.id))
  const withoutDate = milestoneItems.filter(item => !item.due)
  const withoutPhase = milestoneItems.filter(item => !item.stepId || !rowIds.has(item.stepId))
  const outside = milestoneItems.filter(item => item.due && columnForDate(item.due, columns, granularity) < 0)

  const updateDeadline = (id, date) => {
    if (!canEdit) return
    setData(current => ({ ...current, activity_deadlines: { ...(current.activity_deadlines || {}), [id]: date } }))
  }

  return (
    <div className="w-full max-w-full min-w-0 overflow-hidden space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {title ? <h2 className="lpw-section-title flex-1 min-w-[200px]">{title}</h2> : <span className="flex-1" />}
        <div className="flex items-center gap-3 text-xs" aria-live="polite">
          {saving ? <span className="text-gray-500">Salvataggio...</span> :
           hasUnsavedChanges ? <span className="text-orange-600 font-medium">Modifiche non salvate</span> :
           lastSaved ? <span className="text-gray-500">Salvato alle {lastSaved.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })}</span> :
           <span className="text-gray-400">Salvato</span>}
          {(hasUnsavedChanges || saveError) && (
            <button
              type="button"
              onClick={() => doSave(false)}
              disabled={saving}
              className="bg-primary text-white px-3 py-1.5 rounded-lg text-xs font-medium hover:bg-primary-light disabled:opacity-50"
            >
              Salva ora
            </button>
          )}
          {lockable && canModify && (
            editMode ? (
              <button
                type="button"
                onClick={finishEdit}
                disabled={saving}
                className="px-4 py-1.5 border rounded-lg text-sm font-medium bg-white hover:bg-gray-50 disabled:opacity-50"
              >
                Fine modifica
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setEditMode(true)}
                className="bg-primary text-white px-4 py-1.5 rounded-lg text-sm font-medium hover:bg-primary-light"
              >
                Modifica
              </button>
            )
          )}
        </div>
      </div>

      {(!quartersOnly || canEdit) && (
      <div className="flex flex-wrap items-end gap-3">
        {quartersOnly ? (
          <>
            <div>
              <label htmlFor="mp-year-start" className="block text-xs font-bold text-gray-600 uppercase mb-1">Anno inizio</label>
              <input
                id="mp-year-start"
                type="number"
                min="2000"
                max="2100"
                value={startDate.slice(0, 4)}
                onChange={(e) => setYearRange('start', e.target.value)}
                disabled={!canEdit}
                className="w-28 border rounded-lg px-3 py-1.5 text-sm bg-white disabled:bg-gray-50 disabled:text-gray-500"
              />
            </div>
            <div>
              <label htmlFor="mp-year-end" className="block text-xs font-bold text-gray-600 uppercase mb-1">Anno fine</label>
              <input
                id="mp-year-end"
                type="number"
                min="2000"
                max="2100"
                value={columns.length ? columns[columns.length - 1].year : ''}
                onChange={(e) => setYearRange('end', e.target.value)}
                disabled={!canEdit}
                className="w-28 border rounded-lg px-3 py-1.5 text-sm bg-white disabled:bg-gray-50 disabled:text-gray-500"
              />
            </div>
          </>
        ) : (
          <>
        <div>
          <span className="block text-xs font-bold text-gray-600 uppercase mb-1">Granularità</span>
          <div role="group" aria-label="Granularità" className="inline-flex rounded-lg border bg-gray-50 p-0.5">
            {GRANULARITIES.map(g => (
              <button
                key={g.id}
                type="button"
                aria-pressed={granularity === g.id}
                onClick={() => setGranularity(g.id)}
                disabled={!canEdit}
                className={`whitespace-nowrap px-3 py-1.5 text-sm rounded-md transition-colors disabled:cursor-default ${
                  granularity === g.id
                    ? 'bg-primary text-white font-medium shadow-sm'
                    : canEdit ? 'text-gray-600 hover:bg-gray-200' : 'text-gray-400'
                }`}
              >
                {g.label}
              </button>
            ))}
          </div>
        </div>
        <div>
          <label htmlFor="mp-start-date" className="block text-xs font-bold text-gray-600 uppercase mb-1">Data iniziale</label>
          <input
            id="mp-start-date"
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            disabled={!canEdit}
            className="w-40 border rounded-lg px-3 py-1.5 text-sm bg-white disabled:bg-gray-50 disabled:text-gray-500"
          />
        </div>
        <div>
          <label htmlFor="mp-duration" className="block text-xs font-bold text-gray-600 uppercase mb-1">
            Durata
          </label>
          <input
            id="mp-duration"
            type="number"
            min="1"
            max={MAX_DURATION[granularity] || 60}
            value={durationDraft ?? String(durationCount)}
            onChange={(e) => setDurationCount(e.target.value)}
            onBlur={() => setDurationDraft(null)}
            disabled={!canEdit}
            className="w-20 border rounded-lg px-3 py-1.5 text-sm bg-white disabled:bg-gray-50 disabled:text-gray-500"
          />
        </div>
          </>
        )}
        {canEdit && (
          <button
            type="button"
            onClick={addStep}
            className="ml-auto bg-primary text-white px-4 py-2 rounded-lg text-sm font-medium flex items-center gap-1.5 hover:bg-primary-light"
          >
            <Plus size={16} /> Aggiungi step
          </button>
        )}
      </div>
      )}

      {saveError && <p role="alert" className="text-sm text-red-700">Master Plan non salvato: {saveError}. Premi Salva ora per riprovare.</p>}
      {activities !== null && activitiesError && <p role="alert" className="text-xs text-red-700">{activitiesError}</p>}
      {selectedActivityIds !== null && <ActivityInspector items={milestoneItems.filter(item => selectedActivityIds.includes(item.id))} onClose={() => setSelectedActivityIds(null)} onOpenPhase={onOpenActivityPhase} onDeadlineChange={updateDeadline} />}

      <div className="flex flex-wrap items-center justify-end gap-x-4 gap-y-2 text-xs">
        {activities !== null && <>
          <button type="button" className="border rounded px-2 py-1" onClick={() => setSelectedActivityIds(milestoneItems.map(item => item.id))}>Attività e scadenze ({milestoneItems.length})</button>
          <button type="button" disabled={activitiesLoading} className="border rounded px-2 py-1 disabled:opacity-50" onClick={onRefreshActivities}>{activitiesLoading ? 'Caricamento...' : 'Aggiorna attività'}</button>
          {withoutDate.length > 0 && <button type="button" className="text-amber-800 underline" onClick={() => setSelectedActivityIds(withoutDate.map(item => item.id))}>Senza scadenza ({withoutDate.length})</button>}
          {outside.length > 0 && <button type="button" className="text-amber-800 underline" onClick={() => setSelectedActivityIds(outside.map(item => item.id))}>Fuori intervallo ({outside.length})</button>}
          {withoutPhase.length > 0 && <button type="button" className="text-amber-800 underline" onClick={() => setSelectedActivityIds(withoutPhase.map(item => item.id))}>Senza fase corrispondente ({withoutPhase.length})</button>}
        </>}
        {ROW_TYPES.map(row => (
          <div key={row.id} className="flex items-center gap-1">
            <div className="w-3.5 h-3.5 border rounded" style={{ backgroundColor: row.color }} />
            <span>{row.label}</span>
          </div>
        ))}
        <div className="flex items-center gap-1">
          <div className="w-0.5 h-4 bg-red-500" />
          <span>Oggi</span>
        </div>
      </div>

      {/* Griglia Gant */}
      <div className="w-full max-w-full min-w-0 bg-white rounded-lg border border-warm-border overflow-hidden">
        <div
          ref={gridScrollRef}
          className="block w-full max-w-full min-w-0 overflow-x-auto overflow-y-hidden overscroll-x-contain"
          style={{
            WebkitOverflowScrolling: 'touch',
            scrollbarGutter: 'stable',
          }}
        >
          <div
            className="inline-block align-top"
            style={{
              width: columns.length * CELL_WIDTH + FIXED_COLUMNS_WIDTH,
              minWidth: columns.length * CELL_WIDTH + FIXED_COLUMNS_WIDTH,
            }}
          >
          {/* Header anni */}
          <div className="flex border-b bg-primary text-white sticky top-0 z-10">
            <div className="w-12 flex-shrink-0 sticky left-0 z-30 bg-primary px-2 py-2 text-xs font-bold text-center border-r border-white/20"></div>
            <div className="relative flex-shrink-0 sticky left-12 z-30 bg-primary px-3 py-2 text-xs font-bold border-r border-white/20" style={{ width: labelWidth, minWidth: labelWidth, ...STICKY_SHADOW }}>
              {stepsLabel}
              <div
                role="separator"
                aria-orientation="vertical"
                aria-label="Larghezza colonna step"
                tabIndex={0}
                title="Trascina per cambiare la larghezza (doppio clic per ripristinare)"
                onMouseDown={startLabelResize}
                onDoubleClick={() => setLabelWidth(LABEL_DEFAULT)}
                onKeyDown={onLabelResizeKey}
                className="absolute right-0 top-0 bottom-0 w-2 cursor-col-resize hover:bg-gold/70 focus-visible:bg-gold/70 outline-none"
              />
            </div>
            {yearGroups.map((yg, i) => (
              <div
                key={i}
                className="border-r border-white/20 text-center font-bold text-xs py-2"
                style={{ width: yg.count * CELL_WIDTH }}
              >
                {yg.year}
              </div>
            ))}
          </div>

          {/* Header periodi */}
          <div className="flex border-b bg-gray-50">
            <div className="w-12 flex-shrink-0 sticky left-0 z-30 bg-gray-50 border-r" />
            <div className="flex-shrink-0 sticky left-12 z-30 bg-gray-50 border-r" style={{ width: labelWidth, minWidth: labelWidth, ...STICKY_SHADOW }} />
            {columns.map((col, ci) => {
              const current = isTodayColumn(ci)

              return (
                <div
                  key={ci}
                  className={`relative border-r flex flex-col items-center justify-center text-[10px] py-1 ${
                    current
                      ? 'bg-red-50 text-red-700 font-bold'
                      : 'text-gray-500'
                  }`}
                  style={{
                    width: CELL_WIDTH,
                    minWidth: CELL_WIDTH,
                    borderLeft: current
                      ? '2px solid #ef4444'
                      : undefined,
                  }}
                >
                  {col.label}
                  {current && (
                    <span className="absolute -top-1 left-0 w-2 h-2 bg-red-500 rotate-45 -translate-x-1" />
                  )}
                </div>
              )
            })}
          </div>

          {/* Righe steps */}
          {data.steps.map((step, idx) => (
            <div
              key={step.id}
              className="group flex border-b border-gray-300"
              style={{ backgroundColor: stripeColor(idx) }}
            >
              <div
                className="w-12 flex-shrink-0 sticky left-0 z-30 px-2 py-2 text-sm font-bold text-center border-r flex items-center justify-center text-primary"
                style={{ backgroundColor: stripeColor(idx) }}
              >
                {step.num}
              </div>

              <div
                className="flex-shrink-0 sticky left-12 z-30 px-2 py-1 border-r flex items-center gap-1 min-w-0"
                style={{ backgroundColor: stripeColor(idx), width: labelWidth, minWidth: labelWidth, ...STICKY_SHADOW }}
              >
                {editingStepId === step.id ? (
                  <input
                    autoFocus
                    value={step.label}
                    onChange={(e) => updateStepLabel(step.id, e.target.value)}
                    onBlur={() => setEditingStepId(null)}
                    onKeyDown={(e) => e.key === 'Enter' && setEditingStepId(null)}
                    aria-label="Nome step"
                    className="w-full border rounded px-2 py-1 text-sm"
                  />
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => canEdit && setEditingStepId(step.id)}
                      className={`flex-1 min-w-0 text-left text-sm text-gray-800 px-2 py-1 rounded ${canEdit ? 'hover:bg-gray-100' : 'cursor-default'}`}
                      title={canEdit ? 'Modifica nome' : step.label}
                    >
                      <span className="block whitespace-normal break-words leading-snug">{step.label}</span>
                    </button>
                    <div className={`${canEdit ? 'hidden group-hover:flex group-focus-within:flex' : 'hidden'} flex-shrink-0 items-center`}>
                      <button type="button" onClick={() => moveStep(step.id, 'up')} disabled={idx === 0} aria-label="Sposta su" title="Sposta su" className="p-1 rounded text-gray-500 hover:bg-gray-200 disabled:opacity-30">
                        <ChevronUp size={14} />
                      </button>
                      <button type="button" onClick={() => moveStep(step.id, 'down')} disabled={idx === data.steps.length - 1} aria-label="Sposta giù" title="Sposta giù" className="p-1 rounded text-gray-500 hover:bg-gray-200 disabled:opacity-30">
                        <ChevronDown size={14} />
                      </button>
                      <button type="button" onClick={() => clearRow(step.id)} aria-label="Pulisci riga" title="Pulisci riga" className="p-1 rounded text-gray-500 hover:bg-gray-200">
                        <Eraser size={14} />
                      </button>
                      <button type="button" onClick={() => removeStep(step.id)} aria-label="Elimina step" title="Elimina step" className="p-1 rounded text-red-500 hover:bg-red-50">
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </>
                )}
              </div>

              <div className="relative flex flex-col select-none">
                {activities !== null && <MilestoneMarkers items={milestoneItems} stepId={step.id} columns={columns} granularity={granularity} cellWidth={CELL_WIDTH} today={today} onSelect={setSelectedActivityIds} />}
                {ROW_TYPES.map(row => {
                  const interval = getDisplayInterval(step, row.id)

                  return (
                    <div
                      key={row.id}
                      className={`flex flex-1 ${row.id === 'planned' ? 'border-b' : ''}`}
                    >
                      {columns.map((col, columnIndex) => {
                        const active = isColumnInInterval(col, interval)
                        const isStart = active && col.fullDate === interval?.start
                        const isEnd = active && col.fullDate === interval?.end
                        const current = isTodayColumn(columnIndex)

                        const currentOperation =
                          dragState?.stepId === step.id &&
                          dragState?.rowType === row.id
                            ? dragState.mode
                            : null

                        return (
                          <button
                            key={`${row.id}_${columnIndex}`}
                            type="button"
                            onMouseDown={(event) => startDrag(
                              step,
                              row.id,
                              columnIndex,
                              event
                            )}
                            onMouseEnter={() => updateDrag(
                              step.id,
                              row.id,
                              columnIndex
                            )}
                            className="relative border-r transition-opacity hover:opacity-90"
                            style={{
                              width: CELL_WIDTH,
                              minWidth: CELL_WIDTH,
                              minHeight: '26px',
                              borderRightColor: active
                                ? row.color
                                : undefined,
                              borderTopLeftRadius: isStart
                                ? '6px'
                                : '0',
                              borderBottomLeftRadius: isStart
                                ? '6px'
                                : '0',
                              borderTopRightRadius: isEnd
                                ? '6px'
                                : '0',
                              borderBottomRightRadius: isEnd
                                ? '6px'
                                : '0',
                              cursor: !canEdit
                                ? 'default'
                                : active
                                  ? 'grab'
                                  : 'crosshair',
                              borderLeft: current
                                ? '2px solid #ef4444'
                                : undefined,
                              backgroundColor: active
                                ? row.color
                                : current
                                  ? '#fef2f2'
                                  : 'transparent',
                            }}
                            title={
                              active
                                ? `${row.label}: ${interval.start} - ${interval.end}`
                                : canEdit ? `${row.label}: trascina per creare` : row.label
                            }
                          >
                            {isStart && active && canEdit && (
                              <span
                                onMouseDown={(event) => startResize(
                                  step,
                                  row.id,
                                  'resize-start',
                                  event
                                )}
                                className="absolute left-0 top-0 bottom-0 w-2.5 bg-white bg-opacity-80 rounded-l cursor-w-resize z-10"
                                title="Trascina per modificare la data iniziale"
                              />
                            )}

                            {isEnd && active && canEdit && (
                              <span
                                onMouseDown={(event) => startResize(
                                  step,
                                  row.id,
                                  'resize-end',
                                  event
                                )}
                                className="absolute right-0 top-0 bottom-0 w-2.5 bg-white bg-opacity-80 rounded-r cursor-e-resize z-10"
                                title="Trascina per modificare la data finale"
                              />
                            )}

                            {currentOperation && active && (
                              <span className="absolute inset-0 ring-2 ring-yellow-300 ring-inset pointer-events-none z-20" />
                            )}
                          </button>
                        )
                      })}
                    </div>
                  )
                })}
              </div>
            </div>
          ))}

          {data.steps.length === 0 && (
            <div className="text-center py-12 text-gray-400">
              <p>Nessuno step. Aggiungi il primo!</p>
            </div>
          )}
          </div>
        </div>
      </div>
    </div>
  )
}
