import { createPortal } from 'react-dom'
import { useState, useEffect, useRef } from 'react'
import api from '../../services/api'
import { Plus, ChevronDown } from 'lucide-react'
import { useAllConfigurations } from '../../hooks/useConfigurations'
import ActionPlanFormShared from '../ActionPlanFormShared'
import ActionPlanDetailPanel from '../ActionPlanDetailPanel'
import ActionPlanViews, { ActionPlanViewSwitch, isActionPlanOverdue } from '../ActionPlanViews'
import UserInitials from '../UserInitials'

export function normalizeActionPlanStates(value) {
  const values = Array.isArray(value) ? value : [value]
  return [...new Set(values.filter(item => typeof item === 'string').map(item => item.trim()).filter(Boolean))].sort()
}

function readMeetingStates(key) {
  try {
    const value = key ? JSON.parse(window.localStorage.getItem(key)) : null
    return typeof value?.defaults === 'string' && Array.isArray(value.states)
      ? { defaults: value.defaults, states: normalizeActionPlanStates(value.states) }
      : null
  } catch {
    return null
  }
}

function filterMeetingPlans(plans, states) {
  if (!states.length) return plans
  const selected = new Set(states)
  return plans.filter(plan => selected.has(plan.stato?.trim()))
}

export function ActionPlanStateChoices({ value, onChange, observed = [], label = 'Stati' }) {
  const { configs } = useAllConfigurations()
  const configured = normalizeActionPlanStates((configs.stato_ap || []).map(item => item?.label))
  const choices = normalizeActionPlanStates([
    ...(configured.length ? configured : ['Aperto', 'In Corso', 'Chiuso']),
    ...observed,
    ...value,
  ])
  return (
    <fieldset className="min-w-0">
      <legend className="mb-1 text-sm font-medium">{label}</legend>
      <div className="max-h-44 space-y-0.5 overflow-y-auto rounded-lg border border-gray-200 px-2 py-1">
        {choices.map(stato => (
          <label key={stato} className="flex cursor-pointer items-center gap-2 rounded px-1 py-1 text-sm hover:bg-gray-50">
            <input type="checkbox" checked={value.includes(stato)} onChange={event => {
              onChange(event.target.checked ? normalizeActionPlanStates([...value, stato]) : value.filter(item => item !== stato))
            }} />
            <span className="min-w-0 break-words">{stato}</span>
          </label>
        ))}
      </div>
      <div className="mt-1 flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="text-gray-500">Nessuna spunta = tutti gli stati</span>
        <button type="button" className="text-primary underline disabled:opacity-40" disabled={!value.length} onClick={() => onChange([])}>Mostra tutti</button>
      </div>
    </fieldset>
  )
}

export default function ActionPlanWidget({ filterReparto, filterStato, filterStati, dashboardId, dashboardName, title = "Action Plan", meetingWidgetId, editMode = false }) {
  const [plans, setPlans] = useState([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [editingAP, setEditingAP] = useState(null)
  const [selectedAP, setSelectedAP] = useState(null)
  const [viewMode, setViewMode] = useState('list')

  const { configs } = useAllConfigurations()
  const statiConfig = configs.stato_ap || []

  const filtroMeeting = Boolean(dashboardId && meetingWidgetId)
  const storageKey = filtroMeeting ? `lpw:meeting:action-plan:reparto:${JSON.stringify([dashboardId, meetingWidgetId])}` : null
  const [repartoSalvato, setRepartoSalvato] = useState(() => {
    try { return storageKey ? window.localStorage.getItem(storageKey) : null } catch { return null }
  })
  const reparto = (filtroMeeting ? repartoSalvato : null) ?? filterReparto ?? ''
  const statiKey = filtroMeeting ? `lpw:meeting:action-plan:stati:${JSON.stringify([dashboardId, meetingWidgetId])}` : null
  const statiPredefiniti = normalizeActionPlanStates(Array.isArray(filterStati) ? filterStati : filterStato)
  const defaults = JSON.stringify(statiPredefiniti)
  const [statiSalvati, setStatiSalvati] = useState(() => readMeetingStates(statiKey))
  const statiSelezionati = statiSalvati?.defaults === defaults ? statiSalvati.states : statiPredefiniti
  const statiDialog = useRef(null)

  function scegliStati(states) {
    const value = { defaults, states }
    setStatiSalvati(value)
    try { window.localStorage.setItem(statiKey, JSON.stringify(value)) } catch { return }
  }

  function usaStatiPredefiniti() {
    setStatiSalvati(null)
    try { window.localStorage.removeItem(statiKey) } catch { return }
  }

  const [catalogo, setCatalogo] = useState([])
  const [catalogoErrore, setCatalogoErrore] = useState(false)
  const [loadError, setLoadError] = useState(false)
  const [refresh, setRefresh] = useState(0)
  const sequence = useRef(0)
  const reparti = [...new Set([reparto, filterReparto, ...catalogo]
    .filter(nome => typeof nome === 'string' && nome.trim()))].sort((a, b) => a.localeCompare(b, 'it'))

  function scegliReparto(value) {
    if (value === reparto) return
    sequence.current += 1
    setLoading(true)
    setRepartoSalvato(value)
    try { window.localStorage.setItem(storageKey, value) } catch { return }
  }

  useEffect(() => {
    if (!filtroMeeting) return
    let active = true
    api.get('/reparti/').then(({ data }) => {
      if (!Array.isArray(data)) throw new Error('Anagrafica reparti non valida')
      if (active) setCatalogo(data.map(item => item?.nome))
    }).catch(() => {
      if (active) setCatalogoErrore(true)
    })
    return () => { active = false }
  }, [filtroMeeting])

  useEffect(() => {
    const request = ++sequence.current
    setLoading(true)
    setLoadError(false)
    const params = new URLSearchParams()
    if (dashboardId) params.append('dashboard_id', dashboardId)
    if (reparto) params.append('reparto', reparto)
    if (!filtroMeeting && filterStato) params.append('stato', filterStato)
    api.get(`/action-plans/?${params.toString()}`).then(({ data }) => {
      if (request === sequence.current) setPlans(Array.isArray(data) ? data : [])
    }).catch(error => {
      if (request !== sequence.current) return
      console.error(error)
      if (filtroMeeting) {
        setPlans([])
        setLoadError(true)
      }
    }).finally(() => {
      if (request === sequence.current) setLoading(false)
    })
    return () => { sequence.current += 1 }
  }, [dashboardId, reparto, filterStato, filtroMeeting, refresh])

  const load = () => setRefresh(value => value + 1)

  async function changeStato(ap, nuovoStato) {
    try {
      await api.patch(`/action-plans/${ap._id}/stato`, { stato: nuovoStato })
      load()
    } catch (err) {
      alert('Errore: ' + (err.response?.data?.detail || err.message))
    }
  }

  async function deleteAP(ap) {
    if (!confirm(`Eliminare ${ap.numero}?\nQuesto rimuove l'Action Plan definitivamente.`)) return
    try {
      await api.delete(`/action-plans/${ap._id}`)
      load()
    } catch (err) {
      alert('Errore: ' + (err.response?.data?.detail || err.message))
    }
  }

  async function cancelAP(plan) {
    const reason = prompt(`Annullare ${plan.numero} - ${plan.titolo}?\nInserisci il motivo:`)
    if (!reason || !reason.trim()) return
    try {
      await api.post(`/action-plans/${plan._id}/cancel`, {
        reason: reason.trim(),
        user: 'Default User',
      })
      load()
    } catch (err) {
      alert('Errore: ' + (err.response?.data?.detail || err.message))
    }
  }

  async function restoreAP(plan) {
    if (!confirm(`Ripristinare ${plan.numero}?`)) return
    try {
      await api.post(`/action-plans/${plan._id}/restore`)
      load()
    } catch (err) {
      alert('Errore: ' + (err.response?.data?.detail || err.message))
    }
  }

  const prefilledParent = dashboardId ? {
    parent_type: 'dashboard',
    parent_id: dashboardId,
    parent_label: dashboardName,
    dashboard_id: dashboardId,
  } : null

  const visiblePlans = filtroMeeting ? filterMeetingPlans(plans, statiSelezionati) : plans

  return (
    <div className="bg-white rounded-xl shadow p-3 h-full flex flex-col overflow-hidden">
      <div className={`flex justify-between items-center gap-2 mb-2 border-b pb-2 ${filtroMeeting ? 'flex-wrap' : ''} ${filtroMeeting && editMode ? 'pr-14' : ''}`}>
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <h3 className="font-bold text-gray-800 text-sm truncate">{title}</h3>
        </div>
        <div className={filtroMeeting ? 'widget-action-btn ml-auto flex min-w-0 flex-wrap items-center justify-end gap-2' : 'flex shrink-0 items-center gap-2'} onMouseDown={(e) => e.stopPropagation()}>
          {filtroMeeting && (
              <>
                <button
                  type="button"
                  aria-haspopup="dialog"
                  onClick={() => statiDialog.current?.showModal()}
                  className="inline-flex shrink-0 items-center gap-1 rounded-md border border-gray-200 bg-white px-2 py-1 text-xs text-gray-800 hover:bg-gray-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
                >
                  Stati{statiSelezionati.length ? ` (${statiSelezionati.length})` : ''}
                  <ChevronDown size={12} aria-hidden="true" />
                </button>
                <dialog ref={statiDialog} aria-label="Filtro stati Action Plan" className="m-auto max-h-[85vh] w-[calc(100%-2rem)] max-w-xs overflow-auto rounded-xl bg-white p-3 text-gray-900 shadow-xl backdrop:bg-black/30">
                  <ActionPlanStateChoices value={statiSelezionati} observed={plans.map(plan => plan.stato)} onChange={scegliStati} />
                  <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
                    {statiSalvati?.defaults === defaults && <button type="button" className="rounded border px-2 py-1 text-xs" onClick={usaStatiPredefiniti}>Usa predefiniti</button>}
                    <button type="button" className="rounded bg-primary px-2 py-1 text-xs text-white" onClick={() => statiDialog.current?.close()}>Chiudi</button>
                  </div>
                </dialog>
                <select
                  aria-label="Filtra Action Plan per reparto"
                  value={reparto}
                  onChange={event => scegliReparto(event.target.value)}
                  className="min-w-0 max-w-[10rem] rounded-md border border-gray-200 bg-white px-2 py-1 text-xs text-gray-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
                >
                  <option value="">Tutti i reparti</option>
                  {reparti.map(nome => <option key={nome} value={nome}>{nome}</option>)}
                </select>
                {catalogoErrore && <span role="status" className="text-xs text-gray-500">Anagrafica reparti non disponibile</span>}
              </>
            )}
            {(filtroMeeting || (!loading && plans.length > 0)) && (
            <ActionPlanViewSwitch value={viewMode} onChange={setViewMode} />
          )}
          <button
            onClick={() => { setEditingAP(null); setShowForm(true) }}
            className="widget-action-btn inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary text-white hover:bg-primary-light focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            title="Aggiungi action plan" aria-label="Aggiungi action plan"
          >
            <Plus size={24} strokeWidth={3} aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="overflow-y-auto flex-1">
        {loading ? (
          <div className="text-center text-gray-400 py-4 text-xs">Caricamento...</div>
        ) : loadError ? (
            <div role="alert" className="py-4 text-center text-xs text-red-700">
              Action Plan non caricati. <button type="button" className="widget-action-btn underline" onClick={load}>Riprova</button>
            </div>
          ) : viewMode === 'list' ? (
            <WidgetActionPlanTable
              plans={visiblePlans}
              statiConfig={statiConfig}
              onSelect={setSelectedAP}
              emptyMessage={filtroMeeting && (reparto || statiSelezionati.length) ? 'Nessun action plan per i filtri impostati' : 'Nessun action plan in questo meeting'}
              onCreate={filtroMeeting && (reparto || statiSelezionati.length) ? null : () => { setEditingAP(null); setShowForm(true) }}
            />
          ) : (
            <ActionPlanViews
            plans={visiblePlans}
            statiConfig={statiConfig}
            onSelectAP={setSelectedAP}
            onEditAP={(p) => { setEditingAP(p); setShowForm(true) }}
            onDeleteAP={deleteAP}
            onChangeStato={changeStato}
            showCollegato={false}
            showStepGant={false}
            showKanban={true}
            showCalendar={true}
            viewMode={viewMode}
            hideViewSwitch
            compact={true}
            emptyMessage={filtroMeeting && (reparto || statiSelezionati.length) ? null : 'Nessun action plan in questo meeting'}
            emptyAction={{
              label: '+ Crea il primo',
              onClick: () => { setEditingAP(null); setShowForm(true) }
            }}
          />
        )}
      </div>

      {(showForm || selectedAP) && createPortal(
        <div className="fixed inset-0 z-[1000]" onClick={event => event.stopPropagation()}>
          {showForm && (
            <ActionPlanFormShared
              plan={editingAP}
              prefilledKaizen={null}
              prefilledParent={editingAP ? null : prefilledParent}
              onClose={() => { setShowForm(false); setEditingAP(null) }}
              onSaved={() => { setShowForm(false); setEditingAP(null); load() }}
            />
          )}
    
          {selectedAP && (
            <ActionPlanDetailPanel
              plan={selectedAP}
              onClose={() => setSelectedAP(null)}
              onUpdated={load}
              onEdit={(p) => { setSelectedAP(null); setEditingAP(p); setShowForm(true) }}
              onCancel={async (p) => { await cancelAP(p); setSelectedAP(null) }}
              onRestore={async (p) => { await restoreAP(p); setSelectedAP(null) }}
              onDelete={async (apId) => { await deleteAP({ _id: apId, numero: selectedAP.numero }); setSelectedAP(null) }}
            />
          )}
        </div>, document.body
      )}
    </div>
  )
}


const WIDGET_CSS = `
.lpw-apw{font-size:12px;line-height:1.45;color:#29251f}
.lpw-apw .apw-scroll{border:1px solid #efeae2;border-radius:8px;overflow-x:hidden}
.lpw-apw .apw-table{width:100%;table-layout:fixed;border-collapse:collapse;font-size:12px}
.lpw-apw .apw-table thead th{position:sticky;top:0;z-index:2;background:#f8f6f2;color:#57524b;font-size:11px;font-weight:600;text-align:left;padding:7px 8px;border-bottom:1px solid #e9e3d9}
.lpw-apw .apw-table tbody tr{border-bottom:1px solid #f1ece5;cursor:pointer}
.lpw-apw .apw-table tbody tr:last-child{border-bottom:0}
.lpw-apw .apw-table tbody tr:hover{background:#faf8f5}
.lpw-apw .apw-table tbody tr:focus-visible{outline:2px solid #947748;outline-offset:-2px}
.lpw-apw .apw-table td{padding:7px 8px;vertical-align:top;min-width:0}
.lpw-apw .apw-wrap{white-space:normal;overflow-wrap:anywhere;word-break:break-word}
.lpw-apw .apw-cut{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.lpw-apw .apw-code{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:11px;color:#615c54}
.lpw-apw .apw-resizer{position:absolute;top:0;right:-3px;z-index:3;width:7px;height:100%;cursor:col-resize;touch-action:none;user-select:none}
.lpw-apw .apw-resizer:hover,.lpw-apw .apw-resizer:active{background:linear-gradient(to right,transparent 3px,rgba(113,83,40,.45) 3px,rgba(113,83,40,.45) 4px,transparent 4px)}
.lpw-apw .apw-resp .text-sm{font-size:11px}
.lpw-apw .apw-resp .h-7{height:22px;width:22px;font-size:10px}
`

const WIDGET_AP_COLUMNS = [
  { id: 'numero', label: '#', width: 78 },
  { id: 'titolo', label: 'Titolo', width: null },
  { id: 'responsabile', label: 'Responsabile', width: 150 },
  { id: 'scadenza', label: 'Scadenza', width: 100 },
  { id: 'stato', label: 'Stato', width: 100 },
]

const WIDGET_WIDTHS_KEY = 'lpw_widget_ap_column_widths_v1'

function readWidgetWidths() {
  try {
    const value = JSON.parse(window.localStorage.getItem(WIDGET_WIDTHS_KEY))
    if (!value || typeof value !== 'object' || Array.isArray(value)) return {}
    const widths = {}
    WIDGET_AP_COLUMNS.forEach(column => {
      const width = Number(value[column.id])
      if (column.width && Number.isFinite(width) && width >= 40) widths[column.id] = Math.min(600, Math.round(width))
    })
    return widths
  } catch {
    return {}
  }
}

function saveWidgetWidths(value) {
  try {
    if (Object.keys(value).length) window.localStorage.setItem(WIDGET_WIDTHS_KEY, JSON.stringify(value))
    else window.localStorage.removeItem(WIDGET_WIDTHS_KEY)
  } catch {
    return
  }
}

function resizeTarget(index) {
  const column = WIDGET_AP_COLUMNS[index]
  return column.width ? { target: column, direction: 1 } : { target: WIDGET_AP_COLUMNS.slice(index + 1).find(item => item.width), direction: -1 }
}

function widgetDeadline(plan, statiConfig) {
  const time = Date.parse(plan.data_scadenza)
  if (!Number.isFinite(time)) return { text: '—', overdue: false, title: '' }
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const due = new Date(time)
  due.setHours(0, 0, 0, 0)
  const days = Math.round((due - today) / 86400000)
  const title = due.toLocaleDateString('it-IT')
  const overdue = isActionPlanOverdue(plan, statiConfig)
  if (!overdue && days < 0) return { text: title, overdue: false, title }
  if (days < 0) return { text: days === -1 ? 'Da 1 giorno' : `Da ${-days} giorni`, overdue: true, title }
  if (days === 0) return { text: 'Oggi', overdue, title }
  return { text: days === 1 ? 'Domani' : `Tra ${days} giorni`, overdue, title }
}

function widgetBadgeClass(stato) {
  const value = String(stato || '').trim().toLowerCase()
  if (['chiuso', 'chiusa', 'completato', 'completata', 'done', 'closed', 'risolto'].includes(value)) return 'lpw-badge-ok'
  if (['in gestione', 'in corso', 'in progress', 'in lavorazione', 'in attesa'].includes(value)) return 'lpw-badge-warn'
  if (['aperto', 'aperta', 'nuovo', 'nuova', 'open'].includes(value)) return 'lpw-badge-info'
  if (['annullato', 'annullata', 'bloccato', 'scaduto', 'cancelled'].includes(value)) return 'lpw-badge-danger'
  return ''
}

function WidgetActionPlanTable({ plans, statiConfig, onSelect, emptyMessage, onCreate }) {
  const [widths, setWidths] = useState(readWidgetWidths)
  const widthsRef = useRef(widths)
  widthsRef.current = widths

  function widthOf(column) {
    return widths[column.id] ?? column.width
  }

  function startResize(event, index) {
    if (event.button !== undefined && event.button !== 0) return
    event.preventDefault()
    event.stopPropagation()
    const { target, direction } = resizeTarget(index)
    if (!target) return
    const startX = event.clientX
    const startWidth = widthsRef.current[target.id] ?? target.width
    const previousCursor = document.body.style.cursor
    const previousSelect = document.body.style.userSelect
    document.body.style.cursor = 'col-resize'
    document.body.style.userSelect = 'none'

    function move(moveEvent) {
      const next = Math.min(600, Math.max(40, Math.round(startWidth + direction * (moveEvent.clientX - startX))))
      setWidths(prev => (prev[target.id] === next ? prev : { ...prev, [target.id]: next }))
    }

    function stop() {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', stop)
      window.removeEventListener('pointercancel', stop)
      document.body.style.cursor = previousCursor
      document.body.style.userSelect = previousSelect
      saveWidgetWidths(widthsRef.current)
    }

    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', stop)
    window.addEventListener('pointercancel', stop)
  }

  function resetWidth(index) {
    const { target } = resizeTarget(index)
    if (!target) return
    setWidths(prev => {
      const next = { ...prev }
      delete next[target.id]
      saveWidgetWidths(next)
      return next
    })
  }

  if (!plans.length) {
    return (
      <div className="py-4 text-center text-xs text-gray-500">
        <p>{emptyMessage}</p>
        {onCreate && <button type="button" onClick={onCreate} onMouseDown={event => event.stopPropagation()} className="widget-action-btn mt-1 text-primary underline">+ Crea il primo</button>}
      </div>
    )
  }

  const sorted = [...plans].sort((a, b) => (Date.parse(a.data_scadenza) || Number.MAX_SAFE_INTEGER) - (Date.parse(b.data_scadenza) || Number.MAX_SAFE_INTEGER))

  return (
    <div className="lpw-apw">
      <style>{WIDGET_CSS}</style>
      <div className="apw-scroll">
        <table className="apw-table" aria-label="Action Plan">
          <colgroup>
            {WIDGET_AP_COLUMNS.map(column => <col key={column.id} style={column.width ? { width: `${widthOf(column)}px` } : undefined} />)}
          </colgroup>
          <thead>
            <tr>
              {WIDGET_AP_COLUMNS.map((column, index) => (
                <th key={column.id} scope="col" className="relative">
                  <span className="apw-cut">{column.label}</span>
                  {index < WIDGET_AP_COLUMNS.length - 1 && (
                    <span
                      role="separator"
                      aria-orientation="vertical"
                      aria-label={`Ridimensiona colonna ${column.label}`}
                      title="Trascina per ridimensionare, doppio clic per ripristinare"
                      onPointerDown={event => startResize(event, index)}
                      onMouseDown={event => event.stopPropagation()}
                      onDoubleClick={() => resetWidth(index)}
                      onClick={event => event.stopPropagation()}
                      className="widget-action-btn apw-resizer"
                    />
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {sorted.map(ap => {
              const due = widgetDeadline(ap, statiConfig)
              return (
                <tr key={ap._id} tabIndex={0} className="widget-action-btn" onMouseDown={event => event.stopPropagation()} onClick={() => onSelect(ap)} onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onSelect(ap) } }}>
                  <td><span className="apw-cut apw-code" title={ap.numero}>{ap.numero}</span></td>
                  <td className="apw-wrap font-medium text-gray-900">{ap.titolo}</td>
                  <td className="overflow-hidden"><span className="apw-resp flex min-w-0"><UserInitials name={ap.responsabile} /></span></td>
                  <td><span className={`apw-cut ${due.overdue ? 'font-semibold text-red-700' : 'text-gray-600'}`} title={due.title}>{due.text}</span></td>
                  <td className="overflow-hidden"><span className={`lpw-badge ${widgetBadgeClass(ap.stato)} inline-block max-w-full truncate align-top`} title={ap.stato}>{ap.stato || '—'}</span></td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}
