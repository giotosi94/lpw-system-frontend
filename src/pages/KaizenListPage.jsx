import { useState, useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { Plus, Search, Filter, ChevronDown, Archive, Trash2, RotateCcw, History } from 'lucide-react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import api from '../services/api'
import { useAllConfigurations } from '../hooks/useConfigurations'
import { usePillars } from '../hooks/usePillars'
import { useAuth } from '../context/AuthContext'
import { usePagePermissions } from '../context/pagePermissions'
import UserPicker from '../components/UserPicker'
import UserInitials from '../components/UserInitials'

const TIPOLOGIE_KAIZEN = [
  { value: 'Quick', label: 'Quick Kaizen', desc: 'Risoluzione rapida (1-3 giorni)' },
  { value: 'Standard', label: 'Standard/Major Kaizen', desc: 'Progetto strutturato (1-4 settimane)' },
  { value: 'Progetto', label: 'Progetto', desc: 'Più filoni, struttura libera (oltre 3 mesi)' },
]

const INITIAL_KAIZEN = {
  titolo: '',
  tipo: 'Quick',
  route_id: '',
  reparto: '',
  linea: '',
  macchina: '',
  tipo_perdita: '',
  perdita: '',
  pillar_id: '',
  dashboard_id: '',
  dashboard_nome: '',
  team_leader_id: null,
  team_leader_nome: '',
  team_members_ids: [],
  team_members_nomi: [],
  team_members_data: [],
}

const INITIAL_FILTERS = {
  search: '',
  tipo: [],
  anno: [],
  stato: [],
  pillar_id: [],
  categoria_perdita: [],
  reparto: [],
  linea: [],
  macchina: [],
  dashboard_id: [],
  creatore_id: null,
  creatore_nome: '',
  team_leader_id: null,
  team_leader_nome: '',
  view: 'all',
}

function giorniDaApertura(dataApertura) {
  if (!dataApertura) return null
  const apertura = new Date(dataApertura)
  const oggi = new Date()
  return Math.floor((oggi - apertura) / (1000 * 60 * 60 * 24))
}

function annoCreazione(kaizen) {
  const anno = new Date(kaizen.created_at || kaizen.data_apertura || '').getFullYear()
  return Number.isNaN(anno) ? '' : String(anno)
}

function GiorniBadge({ giorni, stato }) {
  if (giorni === null) return <span className="text-gray-400">—</span>
  if (stato === 'Chiuso') return <span className="lpw-badge">Chiuso</span>
  let colorClass = 'lpw-badge-ok'
  if (giorni > 30) colorClass = 'lpw-badge-danger'
  else if (giorni > 7) colorClass = 'lpw-badge-warn'
  const label = giorni === 0 ? 'oggi' : `${giorni} giorni`
  return <span className={`lpw-badge ${colorClass}`}>{label}</span>
}

function FilterChip({ active, onClick, label }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`px-3 py-1.5 rounded-lg text-sm border transition-colors ${
        active
          ? 'bg-primary text-white border-primary'
          : 'bg-white text-gray-700 border-warm-border hover:border-primary'
      }`}
    >
      {label}
    </button>
  )
}

function toggleMultiValue(values, value) {
  return values.includes(value) ? values.filter(item => item !== value) : [...values, value]
}

function SearchableMultiSelect({ title, field, options, filters, setFilters, disabled = false, disabledText = '' }) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const rootRef = useRef(null)
  const selected = filters[field] || []
  const filteredOptions = query.trim()
    ? options.filter(option => option.label.toLowerCase().includes(query.trim().toLowerCase()))
    : options
  const selectedLabels = options.filter(option => selected.includes(option.value)).map(option => option.label)

  useEffect(() => {
    if (!open) return undefined
    const closeOutside = event => {
      if (rootRef.current && !rootRef.current.contains(event.target)) setOpen(false)
    }
    const closeEscape = event => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('pointerdown', closeOutside)
    document.addEventListener('keydown', closeEscape)
    return () => {
      document.removeEventListener('pointerdown', closeOutside)
      document.removeEventListener('keydown', closeEscape)
    }
  }, [open])

  useEffect(() => {
    if (!open) setQuery('')
  }, [open])

  useEffect(() => {
    if (disabled) setOpen(false)
  }, [disabled])

  function clearSelection(event) {
    event.stopPropagation()
    setFilters({ ...filters, [field]: [] })
  }

  const label = disabled
    ? (disabledText || title)
    : selectedLabels.length === 0
      ? title
      : selectedLabels.length === 1
        ? `${title}: ${selectedLabels[0]}`
        : `${title} (${selectedLabels.length})`

  return (
    <div className="relative min-w-0" ref={rootRef}>
      <button
        type="button"
        disabled={disabled}
        aria-haspopup="true"
        aria-expanded={open}
        title={label}
        onClick={() => setOpen(value => !value)}
        className={`w-full min-h-10 px-3 py-2 border rounded-lg bg-white text-left text-sm flex items-center justify-between gap-2 disabled:bg-gray-100 disabled:text-gray-400 ${
          selected.length > 0 && !disabled ? 'border-primary text-gray-900' : 'border-warm-border text-gray-600'
        }`}
      >
        <span className="truncate">{label}</span>
        <span className="flex items-center gap-1 flex-shrink-0">
          {selected.length > 0 && !disabled && (
            <span role="button" tabIndex={0} aria-label={`Azzera ${title}`} onClick={clearSelection} onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); clearSelection(event) } }} className="text-gray-400 hover:text-gray-700 px-1" title="Azzera selezione">×</span>
          )}
          <ChevronDown size={15} className={`transition-transform ${open ? 'rotate-180' : ''}`} />
        </span>
      </button>
      {open && !disabled && (
        <div className="absolute z-40 mt-1 w-full min-w-[13rem] bg-white border rounded-lg shadow-xl overflow-hidden">
          <div className="p-2 border-b relative">
            <Search size={14} className="absolute left-4 top-4 text-gray-400" />
            <input type="text" value={query} onChange={event => setQuery(event.target.value)} placeholder="Cerca..." aria-label={`Cerca in ${title}`} className="w-full pl-8 pr-3 py-2 border rounded-md text-sm" autoFocus />
          </div>
          <div className="max-h-56 overflow-y-auto p-1">
            {filteredOptions.length === 0 ? (
              <div className="px-3 py-3 text-sm text-gray-400">Nessun risultato</div>
            ) : filteredOptions.map(option => (
              <label key={option.value} className="flex items-center gap-2 px-3 py-2 rounded-md hover:bg-gray-50 cursor-pointer text-sm">
                <input type="checkbox" checked={selected.includes(option.value)} onChange={() => setFilters({ ...filters, [field]: toggleMultiValue(selected, option.value) })} className="rounded border-gray-300 text-primary focus:ring-primary" />
                <span className="truncate">{option.label}</span>
              </label>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

function macchineDiLinea(linea) {
  const trovate = []
  const viste = new Set()
  const aggiungi = macchina => {
    if (!macchina || macchina.attivo === false || !macchina.nome || viste.has(macchina.nome)) return
    viste.add(macchina.nome)
    trovate.push(macchina)
  }
  ;(linea?.macchine || []).forEach(aggiungi)
  ;(linea?.aree || []).filter(area => area.attivo !== false).forEach(area => (area.macchine || []).forEach(aggiungi))
  return trovate
}

function usePerditeKaizen() {
  const [perdite, setPerdite] = useState([])
  useEffect(() => {
    api.get('/configurazioni/?tipo=perdita_kaizen&attivo=true')
      .then(res => setPerdite(res.data || []))
      .catch(() => setPerdite([]))
  }, [])
  return perdite
}

function perditeDiCategoria(perdite, categorie, categoriaLabel) {
  const categoria = categorie.find(item => item.label === categoriaLabel)
  if (!categoria) return []
  return perdite.filter(item => item.parent_id === categoria._id)
}

const CHECK_COLUMN_WIDTH = 44
const COLUMN_MAX_WIDTH = 1000
const COLUMN_STORAGE_KEY = 'lpw_kaizen_column_widths_v3'
const SORT_STORAGE_KEY = 'lpw_kaizen_sort_v1'
const TABLE_COLUMNS = [
  { key: 'numero', label: '#', title: 'Numero', width: 110, min: 80 },
  { key: 'titolo', label: 'Titolo', width: 340, min: 120 },
  { key: 'stato', label: 'Stato', width: 110, min: 80 },
  { key: 'reparto', label: 'Reparto', width: 170, min: 80 },
  { key: 'linea', label: 'Linea', width: 130, min: 70 },
  { key: 'aperto', label: 'Aperto da', width: 110, min: 80 },
  { key: 'creatore', label: 'Creatore', width: 96, min: 70 },
]
const DEFAULT_COLUMN_WIDTHS = Object.fromEntries(TABLE_COLUMNS.map(column => [column.key, column.width]))
const DEFAULT_TABLE_WIDTH = TABLE_COLUMNS.reduce((sum, column) => sum + column.width, CHECK_COLUMN_WIDTH)
const STATO_ORDER = ['Aperto', 'In Corso', 'Chiuso', 'Cancelled']
const sortCollator = new Intl.Collator('it', { numeric: true, sensitivity: 'base' })

function clampColumnWidth(column, value) {
  return Math.min(Math.max(Math.round(value), column.min), COLUMN_MAX_WIDTH)
}

function readStoredColumnWidths() {
  try {
    const stored = JSON.parse(window.localStorage.getItem(COLUMN_STORAGE_KEY) || 'null')
    if (!stored || typeof stored !== 'object') return null
    const widths = {}
    for (const column of TABLE_COLUMNS) {
      const value = Number(stored[column.key])
      if (!Number.isFinite(value)) return null
      widths[column.key] = clampColumnWidth(column, value)
    }
    return widths
  } catch {
    return null
  }
}

function writeStoredColumnWidths(widths) {
  try {
    window.localStorage.setItem(COLUMN_STORAGE_KEY, JSON.stringify(widths))
  } catch {
    return
  }
}

function readStoredSort() {
  try {
    const saved = JSON.parse(window.localStorage.getItem(SORT_STORAGE_KEY) || 'null')
    if (saved && TABLE_COLUMNS.some(column => column.key === saved.key) && (saved.dir === 'asc' || saved.dir === 'desc')) return saved
    return null
  } catch {
    return null
  }
}

function writeStoredSort(sort) {
  try {
    if (sort) window.localStorage.setItem(SORT_STORAGE_KEY, JSON.stringify(sort))
    else window.localStorage.removeItem(SORT_STORAGE_KEY)
  } catch {
    return
  }
}

function sortValue(kaizen, key) {
  if (key === 'numero') return kaizen.numero || ''
  if (key === 'titolo') return kaizen.titolo || ''
  if (key === 'stato') {
    if (!kaizen.stato) return null
    const index = STATO_ORDER.indexOf(kaizen.stato)
    return index >= 0 ? index : STATO_ORDER.length
  }
  if (key === 'reparto') return kaizen.reparto || ''
  if (key === 'linea') return kaizen.linea || ''
  if (key === 'aperto') {
    const giorni = giorniDaApertura(kaizen.data_apertura)
    return Number.isFinite(giorni) ? giorni : null
  }
  if (key === 'creatore') return kaizen.creatore_nome || ''
  return ''
}

function sortKaizens(items, sort) {
  if (!sort) return items
  const factor = sort.dir === 'desc' ? -1 : 1
  return [...items].sort((a, b) => {
    const va = sortValue(a, sort.key)
    const vb = sortValue(b, sort.key)
    const emptyA = va === null || va === ''
    const emptyB = vb === null || vb === ''
    if (emptyA && emptyB) return 0
    if (emptyA) return 1
    if (emptyB) return -1
    if (typeof va === 'number' && typeof vb === 'number') {
      if (va !== vb) return factor * (va - vb)
      if (sort.key === 'stato') return factor * sortCollator.compare(a.stato || '', b.stato || '')
      return 0
    }
    return factor * sortCollator.compare(String(va), String(vb))
  })
}

function ColumnResizeHandle({ label, width, min, onResize, onCommit, onReset }) {
  const dragRef = useRef(null)
  const [dragging, setDragging] = useState(false)

  useEffect(() => {
    if (!dragging) return undefined
    const previousSelect = document.body.style.userSelect
    const previousCursor = document.body.style.cursor
    document.body.style.userSelect = 'none'
    document.body.style.cursor = 'col-resize'
    return () => {
      document.body.style.userSelect = previousSelect
      document.body.style.cursor = previousCursor
    }
  }, [dragging])

  function finishDrag(event) {
    if (!dragRef.current) return
    dragRef.current = null
    setDragging(false)
    if (event.currentTarget.hasPointerCapture?.(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }
    onCommit()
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
      onPointerDown={event => {
        if (event.button !== undefined && event.button !== 0) return
        event.preventDefault()
        event.stopPropagation()
        event.currentTarget.setPointerCapture(event.pointerId)
        dragRef.current = { startX: event.clientX, startWidth: width }
        setDragging(true)
      }}
      onPointerMove={event => {
        if (!dragRef.current) return
        onResize(dragRef.current.startWidth + event.clientX - dragRef.current.startX, false)
      }}
      onPointerUp={finishDrag}
      onPointerCancel={finishDrag}
      onLostPointerCapture={finishDrag}
      onClick={event => event.stopPropagation()}
      onDoubleClick={event => { event.stopPropagation(); onReset() }}
      onKeyDown={event => {
        if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
        event.preventDefault()
        const step = event.shiftKey ? 40 : 10
        onResize(width + (event.key === 'ArrowRight' ? step : -step), true)
      }}
      className="group absolute top-0 right-0 h-full w-3 z-10 cursor-col-resize touch-none focus:outline-none"
    >
      <span className={`absolute right-0 top-3 bottom-3 w-px transition-colors ${dragging ? 'bg-primary' : 'bg-gray-300 group-hover:bg-primary group-focus-visible:bg-primary'}`} />
    </span>
  )
}

function SortHeaderButton({ column, sort, onToggle }) {
  const active = sort?.key === column.key
  const name = column.title || column.label
  const state = active ? (sort.dir === 'asc' ? 'crescente' : 'decrescente') : 'non ordinata'
  return (
    <button
      type="button"
      onClick={() => onToggle(column.key)}
      title="Clicca per ordinare"
      aria-label={`Ordina per ${name}, attualmente ${state}`}
      className={`flex w-full min-w-0 items-center gap-1 pr-2 text-left font-semibold rounded focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${active ? 'text-gray-800' : 'hover:text-gray-800'}`}
    >
      <span className="truncate">{column.label}</span>
      <span aria-hidden="true" className={`shrink-0 text-[10px] leading-none ${active ? 'text-primary' : 'text-gray-300'}`}>
        {active ? (sort.dir === 'asc' ? '▲' : '▼') : '↕'}
      </span>
    </button>
  )
}

export default function KaizenListPage() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const [kaizens, setKaizens] = useState([])
  const [showModal, setShowModal] = useState(false)
  const [newKaizen, setNewKaizen] = useState(INITIAL_KAIZEN)

  useEffect(() => {
    if (searchParams.get('new') === '1') {
      const did = searchParams.get('dashboard_id') || ''
      const dnome = searchParams.get('dashboard_nome') || ''
      setNewKaizen({ ...INITIAL_KAIZEN, dashboard_id: did, dashboard_nome: dnome })
      setShowModal(true)
      setSearchParams({}, { replace: true })
    }
  }, [searchParams, setSearchParams])

  const [filters, setFilters] = useState(INITIAL_FILTERS)
  const [showFilters, setShowFilters] = useState(false)
  const storedColumnWidths = useRef(readStoredColumnWidths())
  const [columnWidths, setColumnWidths] = useState(() => storedColumnWidths.current || DEFAULT_COLUMN_WIDTHS)
  const columnWidthsRef = useRef(columnWidths)
  const tableWrapRef = useRef(null)
  const [sort, setSort] = useState(readStoredSort)
  const [dashboards, setDashboards] = useState([])
  const [routes, setRoutes] = useState([])
  const [routeError, setRouteError] = useState('')
  const { configs } = useAllConfigurations()
  const perditeKaizen = usePerditeKaizen()
  const { pillars } = usePillars()
  const { user } = useAuth()
  const isAdmin = user?.role === 'admin'
  const { canViewKaizenType } = usePagePermissions()
  const tipoVisibile = tipo => canViewKaizenType(tipo)
  const tipologieConsentite = TIPOLOGIE_KAIZEN.filter(item => tipoVisibile(item.value))

  useEffect(() => {
    if (!showModal || tipologieConsentite.length === 0) return
    if (!tipologieConsentite.some(item => item.value === newKaizen.tipo)) {
      setNewKaizen(current => ({ ...current, tipo: tipologieConsentite[0].value }))
    }
  }, [showModal, newKaizen.tipo, tipologieConsentite.length])

  useEffect(() => {
    writeStoredSort(sort)
  }, [sort])

  function toggleSort(key) {
    setSort(prev => {
      if (!prev || prev.key !== key) return { key, dir: 'asc' }
      if (prev.dir === 'asc') return { key, dir: 'desc' }
      return null
    })
  }

  const [selected, setSelected] = useState(new Set())
  const [reparti, setReparti] = useState([])

  useEffect(() => {
    api.get('/reparti/').then(res => setReparti(res.data || [])).catch(() => setReparti([]))
    api.get('/dashboards/').then(res => setDashboards(res.data || [])).catch(() => setDashboards([]))
  }, [])

  const loadRoutes = async () => {
    try {
      const res = await api.get('/route-catalog/?stato=pubblicata')
      setRoutes(res.data || [])
      setRouteError('')
      return res.data || []
    } catch (error) {
      setRouteError('Impossibile caricare le Route. Riprova.')
      return null
    }
  }

  const lineeFormDisponibili = useMemo(() => {
    if (!newKaizen.reparto) return []
    const rep = reparti.find(r => r.nome === newKaizen.reparto)
    return rep?.linee?.filter(l => l.attivo !== false) || []
  }, [newKaizen.reparto, reparti])

  const macchineFormDisponibili = useMemo(() => {
    if (!newKaizen.linea) return []
    const linea = lineeFormDisponibili.find(l => l.nome === newKaizen.linea)
    return macchineDiLinea(linea)
  }, [newKaizen.linea, lineeFormDisponibili])

  useLayoutEffect(() => {
    if (storedColumnWidths.current) return
    const wrap = tableWrapRef.current
    if (!wrap) return
    const extra = Math.floor(wrap.clientWidth - DEFAULT_TABLE_WIDTH)
    if (extra <= 0) return
    const fitted = { ...DEFAULT_COLUMN_WIDTHS, titolo: DEFAULT_COLUMN_WIDTHS.titolo + extra }
    columnWidthsRef.current = fitted
    setColumnWidths(fitted)
  }, [])

  function resizeColumn(key, value, persist) {
    const column = TABLE_COLUMNS.find(item => item.key === key)
    const next = { ...columnWidthsRef.current, [key]: clampColumnWidth(column, value) }
    columnWidthsRef.current = next
    setColumnWidths(next)
    if (persist) writeStoredColumnWidths(next)
  }

  function commitColumnWidths() {
    writeStoredColumnWidths(columnWidthsRef.current)
  }

  const tableWidth = TABLE_COLUMNS.reduce((sum, column) => sum + columnWidths[column.key], CHECK_COLUMN_WIDTH)

  const anniDisponibili = useMemo(
    () => [...new Set(kaizens.map(annoCreazione).filter(Boolean))].sort((a, b) => Number(b) - Number(a)),
    [kaizens]
  )

  useEffect(() => {
    if (anniDisponibili.length === 0) return
    setFilters(current => {
      const validi = current.anno.filter(value => anniDisponibili.includes(value))
      return validi.length === current.anno.length ? current : { ...current, anno: validi }
    })
  }, [anniDisponibili])

  const repartiFilterDisponibili = useMemo(() => reparti.filter(r => r.attivo !== false), [reparti])

  const lineeFilterDisponibili = useMemo(() => {
    return repartiFilterDisponibili
      .filter(r => filters.reparto.length === 0 || filters.reparto.includes(r.nome))
      .flatMap(r => r.linee || [])
      .filter((linea, index, array) => linea.attivo !== false && array.findIndex(item => item.nome === linea.nome) === index)
  }, [filters.reparto, repartiFilterDisponibili])

  const macchineFilterDisponibili = useMemo(() => {
    return lineeFilterDisponibili
      .filter(l => filters.linea.length === 0 || filters.linea.includes(l.nome))
      .flatMap(l => macchineDiLinea(l))
      .filter((macchina, index, array) => array.findIndex(item => item.nome === macchina.nome) === index)
  }, [filters.linea, lineeFilterDisponibili])

  function handleRepartoChange(nuovoReparto) {
    setNewKaizen(k => ({ ...k, reparto: nuovoReparto, linea: '', macchina: '' }))
  }

  function handleLineaChange(nuovaLinea) {
    setNewKaizen(k => ({ ...k, linea: nuovaLinea, macchina: '' }))
  }

  useEffect(() => { loadKaizens() }, [])

  const loadKaizens = async () => {
    const [kaizensResult] = await Promise.allSettled([
      api.get('/kaizens/'),
    ])
    const majorsResult = { status: 'fulfilled', value: { data: [] } }
    const kaizensClassici =
      kaizensResult.status === 'fulfilled'
        ? (kaizensResult.value.data || []).map(item => ({
            ...item,
            entity_type: 'kaizen',
          }))
        : []
    const majorKaizens =
      majorsResult.status === 'fulfilled'
        ? (majorsResult.value.data || []).map(item => ({
            ...item,
            entity_type: 'major_kaizen',
            livello: 'Major',
            tipo: 'Major Kaizen',
            data_apertura: item.data_inizio || item.created_at,
            creatore_nome:
              item.creatore_nome ||
              item.ruoli_progetto?.project_leader?.nome ||
              item.ruoli_progetto?.sponsor?.nome ||
              '',
          }))
        : []
    if (kaizensResult.status === 'rejected') {
      console.error('Errore caricamento Quick e Standard:', kaizensResult.reason)
    }
    if (majorsResult.status === 'rejected') {
      console.error('Errore caricamento Major:', majorsResult.reason)
    }
    const tuttiKaizen = [...kaizensClassici, ...majorKaizens].sort((a, b) => {
      const dataA = new Date(a.created_at || a.data_apertura || 0).getTime()
      const dataB = new Date(b.created_at || b.data_apertura || 0).getTime()
      return dataB - dataA
    })
    setKaizens(tuttiKaizen)
  }

  const toggleSelect = (id) => {
    setSelected(prev => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const toggleSelectAll = (ids) => {
    setSelected(prev => {
      const allSelected = ids.length > 0 && ids.every(id => prev.has(id))
      return allSelected ? new Set() : new Set(ids)
    })
  }

  const archiviaSelezionati = async () => {
    if (selected.size === 0) return
    const contieneMajor = kaizens.some(
      item =>
        selected.has(item._id) &&
        item.entity_type === 'major_kaizen'
    )
    if (contieneMajor) {
      alert(
        'I Major Kaizen non possono ancora essere archiviati. Seleziona soltanto Quick e Standard oppure usa Elimina.'
      )
      return
    }
    if (!confirm(`Archiviare ${selected.size} kaizen?\n\nNon verranno eliminati: restano salvati e li ritrovi nella vista "Archiviati".`)) return
    try {
      await Promise.all([...selected].map(id => api.put(`/kaizens/${id}`, { archiviato: true })))
      setSelected(new Set())
      await loadKaizens()
    } catch (err) {
      alert('Errore archiviazione: ' + (err.response?.data?.detail || err.message))
    }
  }

  const ripristinaSelezionati = async () => {
    if (selected.size === 0) return
    try {
      await Promise.all([...selected].map(id => api.put(`/kaizens/${id}`, { archiviato: false })))
      setSelected(new Set())
      loadKaizens()
    } catch (err) {
      alert('Errore ripristino: ' + (err.response?.data?.detail || err.message))
    }
  }

  const eliminaSelezionati = async () => {
    if (selected.size === 0) return
    const elementiSelezionati = kaizens.filter(item =>
      selected.has(item._id)
    )
    const majorSelezionati = elementiSelezionati.filter(
      item => item.entity_type === 'major_kaizen'
    ).length
    const kaizenClassiciSelezionati =
      elementiSelezionati.length - majorSelezionati
    const dettaglio = [
      kaizenClassiciSelezionati > 0
        ? `${kaizenClassiciSelezionati} Quick/Standard`
        : null,
      majorSelezionati > 0
        ? `${majorSelezionati} Major`
        : null,
    ]
      .filter(Boolean)
      .join(' e ')
    if (
      !confirm(
        `ELIMINARE ${dettaglio}?\n\nQuesta azione non può essere annullata dalla Kaizen List.`
      )
    ) {
      return
    }
    try {
      await Promise.all(
        elementiSelezionati.map(item => {
          if (item.entity_type === 'major_kaizen') {
            return api.delete(`/major-kaizen/${item._id}`)
          }
          return api.delete(`/kaizens/${item._id}`)
        })
      )
      setSelected(new Set())
      await loadKaizens()
    } catch (err) {
      console.error('Errore eliminazione Kaizen:', err)
      alert(
        'Errore eliminazione: ' +
          (err.response?.data?.detail || err.message)
      )
    }
  }

  const createKaizen = async () => {
    if (!newKaizen.titolo.trim()) return alert('Inserisci un titolo')
    if (!newKaizen.tipo) return alert('Seleziona una tipologia Kaizen')
    if (!tipoVisibile(newKaizen.tipo)) return alert('Tipologia Kaizen non abilitata per il tuo ruolo')
    if (newKaizen.tipo === 'Major') {
      if (!newKaizen.route_id) return alert('Seleziona una tipologia di progetto (Route)')
      const selectedPillar = pillars.find(
        pillar => pillar._id === newKaizen.pillar_id
      )
      try {
        const payloadMajor = {
          titolo: newKaizen.titolo,
          route_id: newKaizen.route_id,
          creatore_id: user?.id || null,
          creatore_nome:
            user?.full_name ||
            user?.username ||
            'Default User',
          reparto: newKaizen.reparto || null,
          linea: newKaizen.linea || null,
          macchina: newKaizen.macchina || null,
          pillar_id: selectedPillar?._id || null,
          pillar_sigla: selectedPillar?.sigla || null,
          pillar_label:
            selectedPillar?.label ||
            selectedPillar?.nome ||
            selectedPillar?.titolo ||
            null,
          dashboard_id: newKaizen.dashboard_id || null,
          dashboard_nome: newKaizen.dashboard_nome || null,
          project_leader: newKaizen.team_leader_id ? { id: newKaizen.team_leader_id, nome: newKaizen.team_leader_nome } : null,
          team_members: (newKaizen.team_members_data || []).map(member => ({ id: member.id, nome: member.name })),
        }
        const resMajor = await api.post('/major-kaizen/', payloadMajor)
        setShowModal(false)
        setNewKaizen(INITIAL_KAIZEN)
        if (resMajor.data?._id) {
          navigate(`/major-kaizen/${resMajor.data._id}`)
        } else {
          loadKaizens()
        }
      } catch (err) {
        console.error(err)
        alert('Errore creazione Major: ' + (err.response?.data?.detail || err.message))
      }
      return
    }
    try {
      const { team_members_data, ...formClean } = newKaizen
      let team_leader_id = newKaizen.team_leader_id
      let team_leader_nome = newKaizen.team_leader_nome
      let team_members_ids = newKaizen.team_members_ids
      let team_members_nomi = newKaizen.team_members_nomi
      if (newKaizen.tipo === 'Quick') {
        if (!team_leader_id && user?.id) {
          team_leader_id = user.id
          team_leader_nome = user.full_name || user.username || ''
        }
        if ((!team_members_ids || team_members_ids.length === 0) && user?.id) {
          team_members_ids = [user.id]
          team_members_nomi = [user.full_name || user.username || '']
        }
      }
      const payload = {
        ...formClean,
        livello: newKaizen.tipo,
        tipo: TIPOLOGIE_KAIZEN.find(item => item.value === newKaizen.tipo)?.label || newKaizen.tipo,
        creatore_id: user?.id || null,
        creatore_nome: user?.full_name || user?.username || 'Default User',
        team_leader_id,
        team_leader_nome,
        team_members_ids,
        team_members_nomi,
      }
      const res = await api.post('/kaizens/', payload)
      if (newKaizen.pillar_id && res.data?.id) {
        try {
          await api.post(`/pillars/${newKaizen.pillar_id}/link-kaizen`, {
            kaizen_id: res.data.id,
            kaizen_numero: res.data.numero,
            kaizen_titolo: newKaizen.titolo,
          })
        } catch (linkErr) {
          console.warn('Link pillar fallito (ma kaizen creato):', linkErr)
        }
      }
      const fromDashboard = newKaizen.dashboard_id
      setShowModal(false)
      setNewKaizen(INITIAL_KAIZEN)
      if (res.data?.id) {
        navigate(fromDashboard
          ? `/kaizen/${res.data.id}?from_dashboard=${fromDashboard}`
          : `/kaizen/${res.data.id}`)
      } else {
        loadKaizens()
      }
    } catch (err) {
      console.error(err)
      alert('Errore creazione: ' + (err.response?.data?.detail || err.message))
    }
  }

  const activeFiltersCount = useMemo(() => {
    return Object.entries(filters).filter(([k, v]) => {
      if (k === 'search') return false
      if (k === 'view') return v !== 'all'
      if (Array.isArray(v)) return v.length > 0
      if (typeof v === 'boolean') return v === true
      return v !== '' && v !== null && v !== undefined
    }).length
  }, [filters])

  useEffect(() => {
    setFilters(current => {
      const lineeValide = current.reparto.length > 0 ? new Set(lineeFilterDisponibili.map(l => l.nome)) : new Set()
      const linea = current.linea.filter(value => lineeValide.has(value))
      const macchineValide = linea.length > 0 ? new Set(macchineFilterDisponibili.map(m => m.nome)) : new Set()
      const macchina = current.macchina.filter(value => macchineValide.has(value))
      if (linea.length === current.linea.length && macchina.length === current.macchina.length) return current
      return { ...current, linea, macchina }
    })
  }, [filters.reparto, filters.linea, lineeFilterDisponibili, macchineFilterDisponibili])

  function resetFilters() {
    setFilters({ ...INITIAL_FILTERS, search: filters.search })
  }

  const filtered = useMemo(() => {
    return kaizens.filter(k => {
      const tipoConsentito =
        k.entity_type === 'major_kaizen'
          ? 'Major'
          : k.livello ||
            (k.tipo?.includes('Standard') ? 'Standard' : 'Quick')
      if (!canViewKaizenType(tipoConsentito)) return false
      const matchSearch = !filters.search ||
        k.titolo?.toLowerCase().includes(filters.search.toLowerCase()) ||
        k.numero?.toLowerCase().includes(filters.search.toLowerCase())
      const tipoNormalizzato =
        k.entity_type === 'major_kaizen'
          ? 'Major'
          : k.livello ||
            (k.tipo?.includes('Standard') ? 'Standard' : 'Quick')
      const matchTipo = filters.tipo.length === 0 || filters.tipo.includes(tipoNormalizzato)
      const matchAnno = filters.anno.length === 0 || filters.anno.includes(annoCreazione(k))
      const matchStato = filters.stato.length === 0 || filters.stato.includes(k.stato)
      const matchPillar = filters.pillar_id.length === 0 || filters.pillar_id.includes(k.pillar_id)
      const matchCategoria = filters.categoria_perdita.length === 0 ||
        filters.categoria_perdita.includes(k.tipo_perdita) ||
        filters.categoria_perdita.includes(k.categoria)
      const matchReparto = filters.reparto.length === 0 || filters.reparto.includes(k.reparto)
      const matchLinea = filters.linea.length === 0 || filters.linea.includes(k.linea)
      const matchMacchina = filters.macchina.length === 0 || filters.macchina.includes(k.macchina)
      const matchDashboard = filters.dashboard_id.length === 0 || filters.dashboard_id.includes(k.dashboard_id)
      const matchCreatore = !filters.creatore_id || k.creatore_id === filters.creatore_id
      const matchLeader = !filters.team_leader_id || k.team_leader_id === filters.team_leader_id
      let matchView = true
      if (filters.view === 'mine') {
        matchView = k.creatore_id === user?.id ||
                    k.team_leader_id === user?.id ||
                    (k.team_members_ids || []).includes(user?.id)
      } else if (filters.view === 'old30') {
        const g = giorniDaApertura(k.data_apertura)
        matchView = g !== null && g > 30 && k.stato !== 'Chiuso'
      }
      const matchArchive = filters.view === 'archived' ? k.archiviato === true : k.archiviato !== true
      return matchSearch && matchTipo && matchAnno && matchStato && matchPillar && matchCategoria &&
             matchReparto && matchLinea && matchMacchina && matchDashboard &&
             matchCreatore && matchLeader && matchView && matchArchive
    })
  }, [kaizens, filters, user, canViewKaizenType])

  const sortedKaizens = useMemo(() => sortKaizens(filtered, sort), [filtered, sort])

  return (
    <div>
      <div className="flex flex-wrap justify-between items-center gap-3 mb-6">
        <h1 className="lpw-section-title border-0 pb-0 text-xl">Kaizen List</h1>
        <div className="flex flex-wrap gap-2">
          <Link
            to="/kaizen/archivio"
            className="border border-warm-border bg-surface text-gray-700 px-4 py-2 rounded-lg flex items-center gap-2 hover:bg-white"
          >
            <History size={18} /> Archivio storico
          </Link>
          <button
            onClick={() => setShowModal(true)}
            className="bg-primary text-white px-4 py-2 rounded-lg flex items-center gap-2 hover:bg-primary-light"
          >
            <Plus size={18} /> Nuovo Kaizen
          </button>
        </div>
      </div>

      <div className="lpw-card p-3 mb-4">
        <div className="flex flex-wrap gap-2 items-center">
          <div className="relative flex-1 min-w-[200px]">
            <Search size={16} className="absolute left-3 top-2.5 text-gray-400" />
            <input
              type="text"
              placeholder="Cerca per titolo o numero..."
              value={filters.search}
              onChange={(e) => setFilters({ ...filters, search: e.target.value })}
              className="w-full pl-9 pr-3 py-2 border border-warm-border rounded-lg text-sm bg-white"
            />
          </div>
          <button
            type="button"
            onClick={() => setShowFilters(!showFilters)}
            aria-expanded={showFilters}
            className={`px-4 py-2 rounded-lg text-sm flex items-center gap-2 border transition-colors ${
              showFilters || activeFiltersCount > 0
                ? 'bg-primary text-white border-primary'
                : 'bg-white border-warm-border hover:border-primary text-gray-700'
            }`}
          >
            <Filter size={16} />
            Filtri
            {activeFiltersCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-full text-xs font-bold bg-white text-primary">
                {activeFiltersCount}
              </span>
            )}
            <ChevronDown size={14} className={`transition-transform ${showFilters ? 'rotate-180' : ''}`} />
          </button>
          {activeFiltersCount > 0 && (
            <button
              type="button"
              onClick={resetFilters}
              className="px-3 py-2 rounded-lg text-sm border border-warm-border text-gray-700 hover:bg-background"
            >
              Cancella filtri
            </button>
          )}
        </div>

        {showFilters && (
          <div className="mt-3 pt-3 border-t space-y-3">
            <div className="flex flex-wrap gap-2" role="group" aria-label="Vista">
              <FilterChip
                active={filters.view === 'all'}
                onClick={() => setFilters({ ...filters, view: 'all' })}
                label="Tutti"
              />
              <FilterChip
                active={filters.view === 'mine'}
                onClick={() => setFilters({ ...filters, view: 'mine' })}
                label="I miei Kaizen"
              />
              <FilterChip
                active={filters.view === 'old30'}
                onClick={() => setFilters({ ...filters, view: 'old30' })}
                label="Vecchi 30+ giorni"
              />
              <FilterChip
                active={filters.view === 'archived'}
                onClick={() => { setFilters({ ...filters, view: 'archived' }); setSelected(new Set()) }}
                label="Archiviati"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 items-end">
              <SearchableMultiSelect title="Tipologia" field="tipo" options={tipologieConsentite.map(item => ({ value: item.value, label: item.label }))} filters={filters} setFilters={setFilters} />
              <SearchableMultiSelect title="Stato" field="stato" options={[{ value: 'Aperto', label: 'Aperto' }, { value: 'In Corso', label: 'In Corso' }, { value: 'Chiuso', label: 'Chiuso' }]} filters={filters} setFilters={setFilters} />
              <SearchableMultiSelect title="Pillar" field="pillar_id" options={pillars.map(item => ({ value: item._id, label: `${item.sigla} - ${item.label}` }))} filters={filters} setFilters={setFilters} />
              <SearchableMultiSelect title="Categoria perdita" field="categoria_perdita" options={(configs.categorie_perdita || []).map(item => ({ value: item.label, label: item.label }))} filters={filters} setFilters={setFilters} />
              <SearchableMultiSelect title="Reparto" field="reparto" options={repartiFilterDisponibili.map(item => ({ value: item.nome, label: item.nome }))} filters={filters} setFilters={setFilters} />
              <SearchableMultiSelect title="Linea" field="linea" options={lineeFilterDisponibili.map(item => ({ value: item.nome, label: item.nome }))} filters={filters} setFilters={setFilters} disabled={filters.reparto.length === 0} disabledText="Linea (scegli reparto)" />
              <SearchableMultiSelect title="Macchina" field="macchina" options={macchineFilterDisponibili.map(item => ({ value: item.nome, label: item.nome }))} filters={filters} setFilters={setFilters} disabled={filters.linea.length === 0} disabledText="Macchina (scegli linea)" />
              <SearchableMultiSelect title="Meeting" field="dashboard_id" options={dashboards.map(item => ({ value: item._id, label: item.nome || item.label || item.titolo || 'Meeting' }))} filters={filters} setFilters={setFilters} />
              <SearchableMultiSelect title="Anno di creazione" field="anno" options={anniDisponibili.map(anno => ({ value: anno, label: anno }))} filters={filters} setFilters={setFilters} />
              <div className="min-w-0"><div className="text-xs text-gray-500 mb-1">Creatore</div><UserPicker value={filters.creatore_id ? { id: filters.creatore_id, name: filters.creatore_nome } : null} onChange={(selectedUser) => selectedUser ? setFilters({ ...filters, creatore_id: selectedUser.id, creatore_nome: selectedUser.name }) : setFilters({ ...filters, creatore_id: null, creatore_nome: '' })} mode="single" placeholder="Cerca creatore..." /></div>
              <div className="min-w-0"><div className="text-xs text-gray-500 mb-1">Team leader</div><UserPicker value={filters.team_leader_id ? { id: filters.team_leader_id, name: filters.team_leader_nome } : null} onChange={(selectedUser) => selectedUser ? setFilters({ ...filters, team_leader_id: selectedUser.id, team_leader_nome: selectedUser.name }) : setFilters({ ...filters, team_leader_id: null, team_leader_nome: '' })} mode="single" placeholder="Cerca team leader..." /></div>
            </div>
          </div>
        )}
      </div>

      {selected.size > 0 && (
        <div className="bg-primary text-white rounded-lg px-4 py-2 mb-3 flex items-center gap-3">
          <span className="text-sm font-medium">{selected.size} selezionati</span>
          <div className="flex-1" />
          {filters.view === 'archived' ? (
            <button onClick={ripristinaSelezionati} className="flex items-center gap-1 bg-white text-primary px-3 py-1.5 rounded-lg text-sm font-medium hover:bg-gray-100">
              <RotateCcw size={16} /> Ripristina
            </button>
          ) : (
            <button onClick={archiviaSelezionati} className="flex items-center gap-1 bg-white text-primary px-3 py-1.5 rounded-lg text-sm font-medium hover:bg-gray-100">
              <Archive size={16} /> Archivia
            </button>
          )}
          {isAdmin && (
            <button onClick={eliminaSelezionati} className="flex items-center gap-1 bg-red-600 text-white px-3 py-1.5 rounded-lg text-sm font-medium hover:bg-red-700">
              <Trash2 size={16} /> Elimina
            </button>
          )}
          <button onClick={() => setSelected(new Set())} className="text-white opacity-80 hover:opacity-100 text-sm">Annulla</button>
        </div>
      )}

      <div ref={tableWrapRef} className="lpw-card overflow-x-auto">
        <table className="text-sm" style={{ tableLayout: 'fixed', width: tableWidth }}>
          <colgroup>
            <col style={{ width: CHECK_COLUMN_WIDTH }} />
            {TABLE_COLUMNS.map(column => <col key={column.key} style={{ width: columnWidths[column.key] }} />)}
          </colgroup>
          <thead className="bg-background/70">
            <tr className="text-left text-gray-500 border-b border-warm-border">
              <th className="px-3 py-4">
                <input
                  type="checkbox"
                  aria-label="Seleziona tutti"
                  checked={
                    filtered.length > 0 &&
                    filtered.every(k => selected.has(k._id))
                  }
                  onChange={() =>
                    toggleSelectAll(filtered.map(k => k._id))
                  }
                  className="w-4 h-4"
                />
              </th>
              {TABLE_COLUMNS.map(column => (
                <th
                  key={column.key}
                  aria-sort={sort?.key === column.key ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
                  className="relative px-3 py-4 overflow-visible"
                >
                  <SortHeaderButton column={column} sort={sort} onToggle={toggleSort} />
                  <ColumnResizeHandle
                    label={column.title || column.label}
                    width={columnWidths[column.key]}
                    min={column.min}
                    onResize={(value, persist) => resizeColumn(column.key, value, persist)}
                    onCommit={commitColumnWidths}
                    onReset={() => resizeColumn(column.key, column.width, true)}
                  />
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {sortedKaizens.map((k) => {
              const giorni = giorniDaApertura(k.data_apertura)
              return (
                <tr key={k._id} className={`border-t border-warm-border hover:bg-background/60 ${selected.has(k._id) ? 'bg-amber-50' : ''}`}>
                  <td className="px-3 py-4">
                    <input
                      type="checkbox"
                      aria-label={`Seleziona ${k.numero || k.titolo}`}
                      checked={selected.has(k._id)}
                      onChange={() => toggleSelect(k._id)}
                      className="w-4 h-4"
                    />
                  </td>
                  <td className="px-3 py-4 overflow-hidden">
                    <Link
                      to={
                        k.entity_type === 'major_kaizen'
                          ? `/major-kaizen/${k._id}`
                          : `/kaizen/${k._id}`
                      }
                      title={k.numero}
                      className="block truncate text-primary font-mono hover:underline"
                    >
                      {k.numero}
                    </Link>
                  </td>
                  <td className="px-3 py-4 font-medium overflow-hidden">
                    <span title={k.titolo} className="break-words" style={{ display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{k.titolo}</span>
                  </td>
                  <td className="px-3 py-4 overflow-hidden">
                    <span className={`lpw-badge inline-block max-w-full truncate align-middle whitespace-nowrap ${
                        k.stato === 'Aperto' ? 'lpw-badge-info' :
                        k.stato === 'In Corso' ? 'lpw-badge-warn' :
                        k.stato === 'Chiuso' ? '' :
                        'lpw-badge-ok'
                      }`}>{k.stato}</span>
                  </td>
                  <td className="px-3 py-4 text-xs truncate" title={k.reparto || ''}>{k.reparto || '—'}</td>
                  <td className="px-3 py-4 text-xs truncate" title={k.linea || ''}>{k.linea || '—'}</td>
                  <td className="px-3 py-4 whitespace-nowrap overflow-hidden">
                    <GiorniBadge giorni={giorni} stato={k.stato} />
                  </td>
                  <td className="px-3 py-4"><UserInitials name={k.creatore_nome} /></td>
                </tr>
              )
            })}
          </tbody>
        </table>
        {filtered.length === 0 && (
          <div className="text-center text-gray-400 py-12">
            <p>Nessun kaizen trovato</p>
            <button onClick={() => setShowModal(true)} className="text-primary hover:underline mt-2">
              Creane uno nuovo
            </button>
          </div>
        )}
      </div>

      {showModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="bg-primary text-white px-5 py-3 rounded-t-xl flex justify-between items-center sticky top-0 z-10">
              <h2 className="text-lg font-bold">Nuovo Kaizen</h2>
              <button onClick={() => setShowModal(false)} className="hover:bg-primary-light p-1 rounded">✕</button>
            </div>
            <div className="p-5 space-y-3">
              <div>
                <label className="block text-sm font-medium mb-1">
                  Titolo <span className="text-red-500">*</span>
                </label>
                <input
                  value={newKaizen.titolo}
                  onChange={(e) => setNewKaizen({ ...newKaizen, titolo: e.target.value })}
                  className="w-full border rounded-lg px-3 py-2"
                  autoFocus
                />
              </div>

              <div>
                <label className="block text-sm font-medium mb-1">
                  Tipologia Kaizen <span className="text-red-500">*</span>
                </label>
                <select
                  value={newKaizen.tipo}
                  onChange={(e) => setNewKaizen({ ...newKaizen, tipo: e.target.value, route_id: '' })}
                  className="w-full border rounded-lg px-3 py-2"
                >
                  {tipologieConsentite.map(t => (
                    <option key={t.value} value={t.value}>{t.label}</option>
                  ))}
                </select>
                <p className="text-xs text-gray-500 mt-1">
                  {tipologieConsentite.find(t => t.value === newKaizen.tipo)?.desc}
                </p>
              </div>

              {newKaizen.tipo === 'Major' && routeError && (
                <p className="text-sm text-red-700" role="alert">{routeError}</p>
              )}
              {newKaizen.tipo === 'Major' && (
                <div>
                  <label className="block text-sm font-medium mb-1">
                    Tipologia di progetto (Route) <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={newKaizen.route_id}
                    onChange={(e) => setNewKaizen({ ...newKaizen, route_id: e.target.value })}
                    className="w-full border rounded-lg px-3 py-2"
                  >
                    <option value="">Seleziona una Route</option>
                    {routes.map(r => (
                      <option key={r._id} value={r._id}>
                        {r.nome.split('|').pop().trim()}
                      </option>
                    ))}
                  </select>
                  {routes.length === 0 && (
                    <div className="text-xs text-orange-600 mt-1">
                      Nessuna Route pubblicata disponibile.
                    </div>
                  )}
                </div>
              )}

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-sm font-medium mb-1">Reparto</label>
                  <select
                    value={newKaizen.reparto}
                    onChange={(e) => handleRepartoChange(e.target.value)}
                    className="w-full border rounded-lg px-2 py-2 text-sm"
                  >
                    <option value="">Seleziona</option>
                    {reparti.filter(r => r.attivo !== false).map(r => (
                      <option key={r._id} value={r.nome}>
                        {r.nome}{r.codice ? ` [${r.codice}]` : ''}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Linea</label>
                  <select
                    value={newKaizen.linea}
                    onChange={(e) => handleLineaChange(e.target.value)}
                    disabled={!newKaizen.reparto}
                    className="w-full border rounded-lg px-2 py-2 text-sm disabled:bg-gray-100"
                  >
                    <option value="">Seleziona</option>
                    {lineeFormDisponibili.map(l => (
                      <option key={l.id} value={l.nome}>
                        {l.nome}{l.codice ? ` [${l.codice}]` : ''}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Macchina</label>
                  <select
                    value={newKaizen.macchina}
                    onChange={(e) => setNewKaizen({ ...newKaizen, macchina: e.target.value })}
                    disabled={!newKaizen.linea}
                    className="w-full border rounded-lg px-2 py-2 text-sm disabled:bg-gray-100"
                  >
                    <option value="">Seleziona</option>
                    {macchineFormDisponibili.map(m => (
                      <option key={m.id} value={m.nome}>
                        {m.nome}{m.codice ? ` [${m.codice}]` : ''}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <label className="block text-sm font-medium mb-1">Categoria</label>
                  <select
                    value={newKaizen.tipo_perdita}
                    onChange={(e) => setNewKaizen({ ...newKaizen, tipo_perdita: e.target.value, perdita: '' })}
                    className="w-full border rounded-lg px-3 py-2"
                  >
                    <option value="">Nessuna</option>
                    {(configs.categorie_perdita || []).map(p => (
                      <option key={p._id} value={p.label}>{p.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Perdita</label>
                  <select
                    value={newKaizen.perdita}
                    onChange={(e) => setNewKaizen({ ...newKaizen, perdita: e.target.value })}
                    disabled={!newKaizen.tipo_perdita}
                    className="w-full border rounded-lg px-3 py-2 disabled:bg-gray-100"
                  >
                    <option value="">{newKaizen.tipo_perdita ? 'Nessuna' : 'Prima la categoria'}</option>
                    {perditeDiCategoria(perditeKaizen, configs.categorie_perdita || [], newKaizen.tipo_perdita).map(p => (
                      <option key={p._id} value={p.label}>{p.label}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium mb-1">Pillar di appartenenza</label>
                <select
                  value={newKaizen.pillar_id}
                  onChange={(e) => setNewKaizen({ ...newKaizen, pillar_id: e.target.value })}
                  className="w-full border rounded-lg px-3 py-2"
                >
                  <option value="">Nessuno</option>
                  {pillars.map(p => (
                    <option key={p._id} value={p._id}>
                      {p.sigla} — {p.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium mb-1">
                  Meeting di origine
                </label>
                <select
                  value={newKaizen.dashboard_id}
                  onChange={(e) => {
                    const selectedId = e.target.value
                    const selectedDashboard = dashboards.find(d => d._id === selectedId)
                    setNewKaizen({
                      ...newKaizen,
                      dashboard_id: selectedId,
                      dashboard_nome: selectedDashboard ? (selectedDashboard.nome || selectedDashboard.label || selectedDashboard.titolo || 'Meeting') : '',
                    })
                  }}
                  className="w-full border rounded-lg px-3 py-2"
                >
                  <option value="">Nessuno</option>
                  {dashboards.map(d => (
                    <option key={d._id} value={d._id}>
                      {d.nome || d.label || d.titolo || 'Meeting'}
                    </option>
                  ))}
                </select>
                {dashboards.length === 0 && (
                  <div className="text-xs text-orange-600 mt-1">
                    Nessun meeting configurato. Vai su <strong>Meetings</strong> per crearne uno.
                  </div>
                )}
              </div>

              <div className="bg-blue-50 rounded-lg p-3 space-y-3 border border-blue-200">
                <div className="text-xs font-bold uppercase text-blue-800">Team Kaizen</div>
                <div>
                  <label className="block text-sm font-medium mb-1">
                    Team Leader
                  </label>
                  <UserPicker
                    value={
                      newKaizen.team_leader_id
                        ? { id: newKaizen.team_leader_id, name: newKaizen.team_leader_nome }
                        : null
                    }
                    onChange={(selectedUser) => {
                      if (selectedUser) {
                        setNewKaizen({ ...newKaizen, team_leader_id: selectedUser.id, team_leader_nome: selectedUser.name })
                      } else {
                        setNewKaizen({ ...newKaizen, team_leader_id: null, team_leader_nome: '' })
                      }
                    }}
                    mode="single"
                    placeholder="Cerca team leader..."
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">
                    Team Members
                    <span className="text-xs text-gray-500 font-normal ml-1">
                      ({newKaizen.team_members_data?.length || 0})
                    </span>
                  </label>
                  <UserPicker
                    value={newKaizen.team_members_data || []}
                    onChange={(selectedUsers) => {
                      setNewKaizen({
                        ...newKaizen,
                        team_members_data: selectedUsers,
                        team_members_ids: selectedUsers.map(s => s.id),
                        team_members_nomi: selectedUsers.map(s => s.name),
                      })
                    }}
                    mode="multi"
                    placeholder="Aggiungi membri al team..."
                  />
                </div>
              </div>

              <div className="flex gap-2 justify-end pt-3 border-t">
                <button onClick={() => setShowModal(false)} className="px-4 py-2 border rounded-lg">
                  Annulla
                </button>
                <button onClick={createKaizen} className="px-4 py-2 bg-primary text-white rounded-lg hover:bg-primary-light">
                  Crea Kaizen
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
