import { useState, useEffect, useRef } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import GridLayout from 'react-grid-layout'
import api from '../services/api'
import { Save, ArrowLeft, Plus, Trash2, Settings, Edit2, X, Check, Copy } from 'lucide-react'
import ActionPlanWidget from '../components/widgets/ActionPlanWidget'
import KaizenWidget from '../components/widgets/KaizenWidget'
import KPICard from '../components/widgets/KPICard'
import TextBlock from '../components/widgets/TextBlock'
import BIEmbed from '../components/widgets/BIEmbed'
import TableWidget from '../components/widgets/TableWidget'
import ExcelLink from '../components/widgets/ExcelLink'
import PresenzeWidget from '../components/widgets/PresenzeWidget'
import GanttWidget from '../components/widgets/GanttWidget'
import CalendarioEventiWidget, { FONTI_CALENDARIO, CALENDARIO_DEFAULTS } from '../components/widgets/CalendarioEventiWidget'
import ErroriManodoperaWidget from '../components/widgets/ErroriManodoperaWidget'
import TableEditor from '../components/TableEditor'
import 'react-grid-layout/css/styles.css'

const WIDGET_TYPES = [
  { id: 'action_plan', label: 'Action Plan', icon: 'AP', defaultSize: { w: 6, h: 6 } },
  { id: 'kaizen', label: 'Kaizen collegati', icon: 'KZ', defaultSize: { w: 6, h: 6 } },
  { id: 'presenze', label: 'Presenze', icon: 'PR', defaultSize: { w: 8, h: 6 } },
  { id: 'errori_manodopera', label: 'Errori manodopera', icon: 'EM', defaultSize: { w: 4, h: 4 } },
  { id: 'calendario_eventi', label: 'Calendario eventi', icon: 'CAL', defaultSize: { w: 4, h: 8 } },
  { id: 'kpi_card', label: 'KPI Card', icon: 'KPI', defaultSize: { w: 3, h: 3 } },
  { id: 'text_block', label: 'Blocco Testo', icon: 'TXT', defaultSize: { w: 4, h: 4 } },
  { id: 'timer', label: 'Timer', icon: 'TMR', defaultSize: { w: 4, h: 4 } },
  { id: 'bi_embed', label: 'Embed BI', icon: 'BI', defaultSize: { w: 6, h: 6 } },
  { id: 'table', label: 'Tabella', icon: 'TAB', defaultSize: { w: 6, h: 5 } },
  { id: 'excel_embed', label: 'Excel incorporato', icon: 'XLS', defaultSize: { w: 8, h: 8 } },
  { id: 'gantt', label: 'Gantt', icon: 'GNT', defaultSize: { w: 12, h: 8 } },
]

function genTabId() {
  return `tab_${Date.now()}_${Math.floor(Math.random() * 1000)}`
}

function duplicateDashboardTab(source, tabs) {
  const usedIds = new Set(tabs.flatMap(tab => [tab.id, ...(tab.layout || []).map(widget => widget.widget_id)]))
  let sequence = 0
  const stamp = Date.now()
  const nextId = prefix => {
    let candidate
    do {
      candidate = `${prefix}_${stamp}_copy_${++sequence}`
    } while (usedIds.has(candidate))
    usedIds.add(candidate)
    return candidate
  }
  const titles = new Set(tabs.map(tab => tab.titolo.trim().toLowerCase()))
  const base = `${source.titolo} (copia)`
  let titolo = base
  for (let n = 2; titles.has(titolo.toLowerCase()); n += 1) titolo = `${base} ${n}`
  const layout = JSON.parse(JSON.stringify(source.layout || [])).map(widget => ({
    ...widget,
    widget_id: nextId('widget'),
    config: widget.tipo === 'errori_manodopera'
      ? { ...widget.config, erroriManodopera: [] }
      : widget.config,
  }))
  return { id: nextId('tab'), titolo, ordine: tabs.length, layout }
}

function normalizeTabs(data) {
  if (data.tabs && data.tabs.length > 0) {
    return data.tabs
      .map((t, i) => ({
        id: t.id || genTabId(),
        titolo: t.titolo || `Pagina ${i + 1}`,
        ordine: t.ordine ?? i,
        layout: t.layout || [],
      }))
      .sort((a, b) => a.ordine - b.ordine)
  }
  return [{
    id: genTabId(),
    titolo: 'Panoramica',
    ordine: 0,
    layout: data.layout || [],
  }]
}

function timerSeconds(value) {
  const n = Number(value)
  return Number.isInteger(n) && n >= 1 && n <= 86400 ? n : 300
}

function timerMinutes(value) {
  return Number((timerSeconds(value) / 60).toFixed(4))
}

function timerSecondsFromMinutes(value, previous) {
  const minutes = Number(value)
  const seconds = Math.round(minutes * 60)
  return Number.isFinite(minutes) && seconds >= 1 && seconds <= 86400 ? seconds : timerSeconds(previous)
}

function timerAgendaItems(value) {
  return typeof value === 'string'
    ? value.split(/\r?\n/).map(line => line.trim().replace(/^(?:\u2022\s*|[-*]\s+)/, '').trim()).filter(Boolean)
    : []
}

function timerRemaining(deadline, now) {
  return Math.max(0, deadline - now)
}

function timerText(ms) {
  const seconds = Math.ceil(ms / 1000)
  return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`
}

function nextReportZoom(current, step) {
  return Math.max(50, Math.min(200, current + step))
}

function reportZoomOffset(position, size, ratio) {
  return Math.max(0, (position + size / 2) * ratio - size / 2)
}

function ZoomableBI({ config, editMode }) {
  const [zoom, setZoom] = useState(100)
  const [expanded, setExpanded] = useState(false)
  const [fullscreenError, setFullscreenError] = useState(false)
  const frameRef = useRef(null)
  const viewportRef = useRef(null)
  const anchorRef = useRef(null)
  const control = 'inline-flex h-8 min-w-8 items-center justify-center rounded border border-gray-200 bg-white px-2 text-sm font-medium text-primary hover:bg-gray-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-40'

  useEffect(() => {
    const onFullscreenChange = () => setExpanded(document.fullscreenElement === frameRef.current)
    document.addEventListener('fullscreenchange', onFullscreenChange)
    return () => document.removeEventListener('fullscreenchange', onFullscreenChange)
  }, [])

  useEffect(() => {
    const viewport = viewportRef.current
    const anchor = anchorRef.current
    anchorRef.current = null
    if (!viewport || !anchor) return
    viewport.scrollLeft = anchor.left
    viewport.scrollTop = anchor.top
  }, [zoom])

  const changeZoom = next => {
    const viewport = viewportRef.current
    if (!viewport || next === zoom) return
    const ratio = next / zoom
    anchorRef.current = next <= 100 ? { left: 0, top: 0 } : {
      left: reportZoomOffset(viewport.scrollLeft, viewport.clientWidth, ratio),
      top: reportZoomOffset(viewport.scrollTop, viewport.clientHeight, ratio),
    }
    setZoom(next)
  }

  const toggleFullscreen = async () => {
    setFullscreenError(false)
    try {
      if (document.fullscreenElement === frameRef.current) await document.exitFullscreen()
      else await frameRef.current.requestFullscreen()
    } catch {
      setFullscreenError(true)
    }
  }

  if (!config.url) return <BIEmbed config={config} />

  return (
    <div ref={frameRef} className="flex h-full min-w-0 flex-col overflow-hidden rounded-xl border border-gray-200 bg-white">
      <div role="group" aria-label="Zoom report Power BI" className={`meeting-bi-controls flex shrink-0 flex-wrap items-center gap-1 border-b bg-gray-50 px-2 py-1 ${editMode && !expanded ? 'pr-16' : ''}`}>
        <button type="button" className={control} disabled={zoom === 50} aria-label="Riduci zoom report" onClick={() => changeZoom(nextReportZoom(zoom, -5))}>{'\u2212'}</button>
        <button type="button" className={`${control} tabular-nums`} aria-label={`Zoom ${zoom} percento. Adatta il report`} title="Adatta al riquadro" onClick={() => changeZoom(100)}>{zoom}%</button>
        <button type="button" className={control} disabled={zoom === 200} aria-label="Ingrandisci zoom report" onClick={() => changeZoom(nextReportZoom(zoom, 5))}>+</button>
        {typeof document !== 'undefined' && document.fullscreenEnabled && (
          <button type="button" className={`${control} ml-auto`} onClick={toggleFullscreen}>{expanded ? 'Esci da schermo intero' : 'Schermo intero'}</button>
        )}
        {fullscreenError && <span role="status" className="text-xs text-red-700">Schermo intero non disponibile.</span>}
      </div>
      <div ref={viewportRef} role="region" aria-label="Visualizzazione report Power BI" tabIndex={0} className="meeting-bi-controls relative min-h-0 min-w-0 flex-1 overflow-auto overscroll-contain focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary" style={{ scrollbarWidth: 'thin' }}>
        <div className="relative mx-auto overflow-hidden" style={{ width: `${zoom}%`, height: `${zoom}%`, top: zoom < 100 ? `${(100 - zoom) / 2}%` : 0 }}>
          <div className="absolute left-0 top-0" style={{ width: `${10000 / zoom}%`, height: `${10000 / zoom}%`, transform: `scale(${zoom / 100})`, transformOrigin: 'top left' }}>
            <BIEmbed config={config} />
          </div>
        </div>
      </div>
    </div>
  )
}

function excelSharePointUrl(value) {
  try {
    const url = new URL(String(value ?? '').trim().replace(/&amp;/gi, '&'))
    if (url.protocol !== 'https:' || url.hostname !== 'lindt.sharepoint.com' || url.port || url.username || url.password) return null
    return url
  } catch {
    return null
  }
}

function excelEmbedSource(value) {
  const text = String(value ?? '').trim()
  const tag = text.match(/^<iframe\b[^>]*>/i)?.[0]
  const src = tag ? tag.match(/\s+src\s*=\s*(?:"([^"]*)"|'([^']*)')/i) : null
  const url = excelSharePointUrl(tag ? (src?.[1] ?? src?.[2]) : text)
  return url?.searchParams.get('action')?.toLowerCase() === 'embedview' ? url.href : ''
}

function EmbeddedExcel({ config, editMode }) {
  const source = excelEmbedSource(config.excelEmbedSource)
  const workbookUrl = excelSharePointUrl(config.excelOpenUrl)?.href
  const [revision, setRevision] = useState(0)
  const title = config.titolo || 'Excel incorporato'

  return (
    <section className="flex h-full min-w-0 flex-col overflow-hidden rounded-xl border border-gray-200 bg-white">
      <header className={`flex shrink-0 flex-wrap items-center justify-between gap-2 border-b px-3 py-2 ${editMode ? 'pr-16' : ''}`}>
        <h3 className="min-w-0 break-words text-sm font-semibold">{title}</h3>
        <div className="meeting-excel-controls flex flex-wrap items-center gap-3 text-xs font-medium text-primary">
          {source && <button type="button" className="hover:underline" onClick={() => setRevision(value => value + 1)}>Aggiorna</button>}
          {workbookUrl && <a className="hover:underline" href={workbookUrl} target="_blank" rel="noopener noreferrer">Apri in Excel</a>}
        </div>
      </header>
      {source ? (
        <iframe key={revision} title={title} src={source} loading="lazy" className="block min-h-0 w-full flex-1 border-0" />
      ) : (
        <p className="p-4 text-sm text-gray-600">Configura il codice di incorporamento Excel.</p>
      )}
    </section>
  )
}

function MeetingTimer({ config }) {
  const duration = timerSeconds(config.timerSeconds) * 1000
  const agendaItems = timerAgendaItems(config.timerAgenda)
  const [remaining, setRemaining] = useState(duration)
  const [deadline, setDeadline] = useState(null)
  const expired = remaining === 0
  const expirationDialogRef = useRef(null)
  const expirationMessage = String(config.timerMessage ?? '').trim() || 'Tempo scaduto'

  useEffect(() => {
    if (!expired) return
    const dialog = expirationDialogRef.current
    if (!dialog) return
    if (!dialog.open) dialog.showModal()
    return () => {
      if (dialog.open) dialog.close()
    }
  }, [expired])

  useEffect(() => {
    if (deadline === null) return
    const tick = () => {
      const next = timerRemaining(deadline, Date.now())
      setRemaining(next)
      if (!next) setDeadline(null)
    }
    const interval = window.setInterval(tick, 100)
    document.addEventListener('visibilitychange', tick)
    tick()
    return () => {
      window.clearInterval(interval)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [deadline])

  const toggle = () => {
    const now = Date.now()
    if (deadline !== null) {
      setRemaining(timerRemaining(deadline, now))
      setDeadline(null)
    } else {
      const next = remaining || duration
      setRemaining(next)
      setDeadline(now + next)
    }
  }

  const reset = () => {
    setDeadline(null)
    setRemaining(duration)
  }

  return (
    <section className="flex h-full flex-col overflow-auto rounded-xl border border-gray-200 bg-white p-3 shadow-sm">
      <h3 className="shrink-0 truncate border-b pb-2 pr-16 text-sm font-semibold">{config.titolo || 'Timer'}</h3>
      {agendaItems.length > 0 && (
        <ul className="mx-auto w-fit max-w-full shrink-0 list-disc space-y-0.5 break-words pb-1 pl-5 pt-2 text-left text-sm font-medium text-gray-700">
          {agendaItems.map((item, index) => <li key={index}>{item}</li>)}
        </ul>
      )}
      <div className="flex flex-1 flex-col items-center justify-center gap-2 py-2">
        <p role="timer" aria-label="Tempo rimanente" className={`text-3xl font-bold tabular-nums ${expired ? 'text-red-700' : 'text-primary'}`}>{timerText(remaining)}</p>
        <div className="h-1.5 w-full rounded-full bg-gray-200" aria-hidden="true">
          <div className={`h-full rounded-full ${expired ? 'bg-red-700' : 'bg-primary'}`} style={{ width: `${expired ? 100 : Math.min(100, 100 * remaining / duration)}%` }} />
        </div>
        <div role="status" className="w-full">
          {expired && <p className="break-words rounded bg-red-700 px-2 py-1 text-center text-sm font-semibold text-white">{expirationMessage}</p>}
        </div>
      </div>
      <div className="meeting-timer-controls flex shrink-0 flex-wrap justify-center gap-2">
        <button type="button" onClick={toggle} className="rounded-lg bg-primary px-3 py-1.5 text-sm font-medium text-white">
          {deadline !== null ? 'Pausa' : expired ? 'Riavvia' : remaining < duration ? 'Riprendi' : 'Avvia'}
        </button>
        <button type="button" onClick={reset} className="rounded-lg border px-3 py-1.5 text-sm font-medium">Azzera</button>
      </div>
      <dialog
        ref={expirationDialogRef}
        role="alertdialog"
        aria-label="Avviso di scadenza del timer"
        className="fixed inset-0 m-auto max-h-[90vh] w-[calc(100%-2rem)] max-w-lg overflow-auto rounded-2xl border-0 bg-white p-0 text-gray-900 shadow-2xl backdrop:bg-black/50"
      >
        <div className="h-2 bg-red-700" aria-hidden="true" />
        <div className="space-y-4 p-6 text-center sm:p-8">
          <p className="text-4xl font-bold tabular-nums text-red-700" aria-hidden="true">00:00</p>
          <p className="break-words text-2xl font-bold" role="alert">{expirationMessage}</p>
          <form method="dialog">
            <button type="submit" autoFocus className="rounded-lg bg-red-700 px-6 py-2.5 font-semibold text-white hover:bg-red-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-700">OK</button>
          </form>
        </div>
      </dialog>
    </section>
  )
}

export default function DashboardDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [dashboard, setDashboard] = useState(null)
  const [tabs, setTabs] = useState([])
  const [activeTabId, setActiveTabId] = useState(null)
  const [editMode, setEditMode] = useState(false)
  const [saving, setSaving] = useState(false)
  const [savingMemo, setSavingMemo] = useState(false)
  const [memoError, setMemoError] = useState('')
  const [showAddWidget, setShowAddWidget] = useState(false)
  const [editingWidget, setEditingWidget] = useState(null)
  const [editingTitolo, setEditingTitolo] = useState(false)
  const [titoloDraft, setTitoloDraft] = useState('')
  const [renamingTabId, setRenamingTabId] = useState(null)
  const [tabNameDraft, setTabNameDraft] = useState('')

  const gridContainerRef = useRef(null)
  const [gridWidth, setGridWidth] = useState(0)
  const hasDashboard = Boolean(dashboard)

  useEffect(() => {
    if (!hasDashboard) return
    const container = gridContainerRef.current
    if (!container) return

    const measure = () => setGridWidth(container.clientWidth)
    measure()
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', measure)
      return () => window.removeEventListener('resize', measure)
    }
    const observer = new ResizeObserver(measure)
    observer.observe(container)
    return () => observer.disconnect()
  }, [hasDashboard])

  useEffect(() => { loadDashboard() }, [id])

  const loadDashboard = async () => {
    try {
      const res = await api.get(`/dashboards/${id}`)
      setDashboard(res.data)
      const normalized = normalizeTabs(res.data)
      setTabs(normalized)
      setActiveTabId(normalized[0]?.id || null)
    } catch (err) { console.error(err) }
  }

  const activeTab = tabs.find(t => t.id === activeTabId) || tabs[0]

  const saveTitolo = async () => {
    const nuovoTitolo = titoloDraft.trim()
    if (!nuovoTitolo) {
      setEditingTitolo(false)
      return
    }
    try {
      await api.put(`/dashboards/${id}`, { titolo_pagina: nuovoTitolo })
      setDashboard({ ...dashboard, titolo_pagina: nuovoTitolo })
      setEditingTitolo(false)
    } catch (err) {
      console.error(err)
      alert('Errore salvataggio titolo')
    }
  }

  const saveDashboard = async () => {
    if (savingMemo) return
    setSaving(true)
    try {
      const pendingTabName = tabNameDraft.trim()
      const tabsToSave = tabs.map((t, i) => ({
        ...t,
        titolo: t.id === renamingTabId && pendingTabName ? pendingTabName : t.titolo,
        ordine: i,
      }))
      await api.put(`/dashboards/${id}`, { tabs: tabsToSave, layout: tabsToSave[0]?.layout || [] })
      setTabs(tabsToSave)
      setRenamingTabId(null)
      setTabNameDraft('')
      alert('Meeting salvato!')
      setEditMode(false)
    } catch (err) {
      console.error(err)
      alert('Errore salvataggio')
    }
    setSaving(false)
  }

  const updateActiveTabLayout = (updater) => {
    setTabs(prev => prev.map(t => {
      if (t.id !== activeTabId) return t
      const newLayout = typeof updater === 'function' ? updater(t.layout || []) : updater
      return { ...t, layout: newLayout }
    }))
  }

  const addTab = () => {
    const newTab = {
      id: genTabId(),
      titolo: `Pagina ${tabs.length + 1}`,
      ordine: tabs.length,
      layout: [],
    }
    setTabs([...tabs, newTab])
    setActiveTabId(newTab.id)
    setRenamingTabId(newTab.id)
    setTabNameDraft(newTab.titolo)
  }

  const duplicateActiveTab = () => {
    if (!editMode || saving || savingMemo || !activeTab || renamingTabId) return
    const newTab = duplicateDashboardTab(activeTab, tabs)
    const index = tabs.findIndex(tab => tab.id === activeTab.id) + 1
    const next = [...tabs.slice(0, index), newTab, ...tabs.slice(index)]
    setTabs(next.map((tab, ordine) => ({ ...tab, ordine })))
    setActiveTabId(newTab.id)
    setRenamingTabId(newTab.id)
    setTabNameDraft(newTab.titolo)
  }
  const confirmRenameTab = () => {
    const nome = tabNameDraft.trim()
    if (nome) {
      setTabs(prev => prev.map(t => t.id === renamingTabId ? { ...t, titolo: nome } : t))
    }
    setRenamingTabId(null)
    setTabNameDraft('')
  }

  const deleteTab = (tabId) => {
    if (tabs.length <= 1) {
      alert('Deve rimanere almeno un tab.')
      return
    }
    if (!confirm('Eliminare questo tab e tutti i suoi widget?')) return
    const remaining = tabs.filter(t => t.id !== tabId)
    setTabs(remaining)
    if (activeTabId === tabId) {
      setActiveTabId(remaining[0]?.id || null)
    }
  }

  const addWidget = (type) => {
    const widgetType = WIDGET_TYPES.find(w => w.id === type)
    const newWidget = {
      widget_id: `widget_${Date.now()}`,
      tipo: type === 'excel_embed' ? 'excel_link' : type,
      titolo: widgetType.label,
      posizione: { x: 0, y: 0, w: widgetType.defaultSize.w, h: widgetType.defaultSize.h },
      config: type === 'excel_embed' ? { excelMode: 'embed' } : type === 'calendario_eventi' ? { fonte: FONTI_CALENDARIO[0].id, ...CALENDARIO_DEFAULTS } : {},
    }
    updateActiveTabLayout(layout => [...layout, newWidget])
    setShowAddWidget(false)
  }

  const removeWidget = (widgetId) => {
    updateActiveTabLayout(layout => layout.filter(w => w.widget_id !== widgetId))
  }

  const updateWidgetConfig = (widgetId, newConfig) => {
    updateActiveTabLayout(layout => layout.map(w =>
      w.widget_id === widgetId ? { ...w, config: { ...w.config, ...newConfig } } : w
    ))
  }

  const onLayoutChange = (newLayout) => {
    if (!editMode) return
    updateActiveTabLayout(layout => layout.map(w => {
      const l = newLayout.find(item => item.i === w.widget_id)
      if (l) return { ...w, posizione: { x: l.x, y: l.y, w: l.w, h: l.h } }
      return w
    }))
  }

  const saveMemo = async (widgetId, config) => {
    if (saving || savingMemo || !activeTab?.layout?.some(widget => widget.widget_id === widgetId)) return false
    const applyMemo = source => source.map(tab => tab.id !== activeTab.id ? tab : {
      ...tab,
      layout: tab.layout.map(widget => widget.widget_id === widgetId
        ? { ...widget, config: { ...widget.config, ...config } }
        : widget),
    })
    setSavingMemo(true)
    setMemoError('')
    try {
      const next = applyMemo(tabs).map((tab, ordine) => ({ ...tab, ordine }))
      await api.put(`/dashboards/${id}`, { tabs: next, layout: next[0]?.layout || [] })
      setTabs(applyMemo)
      return true
    } catch (error) {
      console.error(error)
      setMemoError('Memo non salvato. Riprova.')
      return false
    } finally {
      setSavingMemo(false)
    }
  }

  const renderWidget = (widget) => {
    switch (widget.tipo) {
      case 'action_plan':
        return <ActionPlanWidget key={`${id}:${widget.widget_id}`} meetingWidgetId={widget.widget_id} editMode={editMode} filterReparto={widget.config.filterReparto} filterStato={widget.config.filterStato} dashboardId={id} dashboardName={dashboard.nome} title={widget.config.titolo || 'Action Plan'} />
      case 'kaizen':
        return <KaizenWidget dashboardId={id} title={widget.config.titolo || 'Kaizen collegati'} />
      case 'kpi_card':
        return <KPICard config={widget.config} />
      case 'text_block':
        return <TextBlock config={widget.config} disabled={savingMemo || saving} onSave={!editMode ? config => saveMemo(widget.widget_id, config) : undefined} />
      case 'timer':
        return <MeetingTimer key={timerSeconds(widget.config.timerSeconds)} config={widget.config} />
      case 'bi_embed':
        return <ZoomableBI key={widget.config.url} config={widget.config} editMode={editMode} />
      case 'table':
        return (
          <TableWidget
            config={widget.config}
            editMode={editMode}
            onChange={(newConfig) => updateWidgetConfig(widget.widget_id, newConfig)}
          />
        )
      case 'excel_link':
        if (widget.config.excelMode === 'embed') return <EmbeddedExcel config={widget.config} editMode={editMode} />
        return <ExcelLink config={widget.config} />
      case 'presenze':
        return (
          <PresenzeWidget
            config={widget.config}
            editMode={editMode}
            onChange={(newConfig) => updateWidgetConfig(widget.widget_id, newConfig)}
          />
        )
      case 'errori_manodopera':
        return <ErroriManodoperaWidget config={widget.config} dashboardId={id} widgetId={widget.widget_id} editMode={editMode} disabled={savingMemo || saving} onChange={config => updateWidgetConfig(widget.widget_id, config)} onSave={!editMode ? config => saveMemo(widget.widget_id, config) : undefined} />
      case 'calendario_eventi':
        return <CalendarioEventiWidget config={widget.config} dashboardId={id} widgetId={widget.widget_id} />
      case 'gantt':
        return (
          <GanttWidget
            config={widget.config}
            onChange={(newConfig) => updateWidgetConfig(widget.widget_id, newConfig)}
            title={widget.config.titolo || 'Gantt'}
          />
        )
      default:
        return <div className="bg-white p-4">Widget sconosciuto</div>
    }
  }

  if (!dashboard) return <div className="text-center py-8">Caricamento...</div>

  const currentLayout = activeTab?.layout || []
  const gridLayout = currentLayout.map(w => ({
    i: w.widget_id,
    x: w.posizione?.x || 0,
    y: w.posizione?.y || 0,
    w: w.posizione?.w || 4,
    h: w.posizione?.h || 4,
  }))

  return (
    <div className="w-full min-w-0">
      {/* Header */}
      <div className="bg-primary text-white rounded-xl p-4 mb-4 flex justify-between items-center">
        <div className="flex items-center gap-3">
          <button onClick={() => navigate('/dashboard')} className="hover:bg-primary-light p-2 rounded">
            <ArrowLeft size={20} />
          </button>
          <div>
            {editingTitolo ? (
              <input
                value={titoloDraft}
                onChange={(e) => setTitoloDraft(e.target.value)}
                onBlur={saveTitolo}
                onKeyDown={(e) => { if (e.key === 'Enter') saveTitolo() }}
                className="text-xl font-bold text-gray-800 rounded px-2 py-1"
                autoFocus
              />
            ) : (
              <h1
                className="text-xl font-bold cursor-pointer hover:opacity-80"
                title="Clicca per modificare il titolo"
                onClick={() => {
                  setTitoloDraft(dashboard.titolo_pagina || dashboard.nome)
                  setEditingTitolo(true)
                }}
              >
                {dashboard.titolo_pagina || dashboard.nome}
              </h1>
            )}
            <p className="text-xs text-gray-300">{dashboard.tipo} &middot; {dashboard.visibilita}</p>
          </div>
        </div>
        <div className="flex gap-2">
          {editMode ? (
            <>
              <button onClick={() => setShowAddWidget(true)} className="bg-white text-primary px-3 py-2 rounded-lg flex items-center gap-2 hover:bg-gray-100">
                <Plus size={16} /> Widget
              </button>
              <button onClick={saveDashboard} disabled={saving || savingMemo} className="bg-green-500 text-white px-3 py-2 rounded-lg flex items-center gap-2 hover:bg-green-600">
                <Save size={16} /> {saving ? '...' : 'Salva'}
              </button>
            </>
          ) : (
            <button onClick={() => setEditMode(true)} disabled={savingMemo || saving} className="bg-white text-primary px-3 py-2 rounded-lg flex items-center gap-2 hover:bg-gray-100 disabled:opacity-50">
              <Edit2 size={16} /> Modifica
            </button>
          )}
        </div>
      </div>

      {/* Barra Tab */}
      <div className="flex items-center gap-1 mb-6 border-b overflow-x-auto">
        {tabs.map(tab => (
          <div key={tab.id} className="flex items-center flex-shrink-0">
            {renamingTabId === tab.id ? (
              <div className="flex items-center gap-1 px-2 py-1">
                <input
                  value={tabNameDraft}
                  onChange={(e) => setTabNameDraft(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') confirmRenameTab() }}
                  className="border rounded px-2 py-1 text-sm w-32"
                  autoFocus
                />
                <button onClick={confirmRenameTab} className="text-green-600 hover:bg-green-50 p-1 rounded">
                  <Check size={15} />
                </button>
              </div>
            ) : (
              <button
                onClick={() => setActiveTabId(tab.id)}
                onDoubleClick={() => {
                  if (editMode) {
                    setRenamingTabId(tab.id)
                    setTabNameDraft(tab.titolo)
                  }
                }}
                className={`px-4 py-2 font-medium text-sm whitespace-nowrap flex items-center gap-2 ${
                  activeTabId === tab.id
                    ? 'border-b-2 border-primary text-primary'
                    : 'text-gray-500 hover:text-gray-700'
                }`}
              >
                {tab.titolo}
                {editMode && activeTabId === tab.id && (
                  <span className="flex items-center gap-1">
                    <span
                      role="button"
                      tabIndex={0}
                      onClick={(e) => { e.stopPropagation(); setRenamingTabId(tab.id); setTabNameDraft(tab.titolo) }}
                      className="text-gray-400 hover:text-primary"
                      title="Rinomina"
                    >
                      <Edit2 size={13} />
                    </span>
                    {tabs.length > 1 && (
                      <span
                        role="button"
                        tabIndex={0}
                        onClick={(e) => { e.stopPropagation(); deleteTab(tab.id) }}
                        className="text-gray-400 hover:text-red-500"
                        title="Elimina tab"
                      >
                        <X size={14} />
                      </span>
                    )}
                  </span>
                )}
              </button>
            )}
          </div>
        ))}
        {editMode && (
          <button
            onClick={addTab}
            className="px-3 py-2 text-sm text-primary hover:bg-blue-50 rounded flex items-center gap-1 flex-shrink-0"
            title="Aggiungi tab"
          >
            <Plus size={15} /> Tab
          </button>
        )}
        {editMode && activeTab && (
          <button
            type="button"
            onClick={duplicateActiveTab}
            disabled={saving || savingMemo || Boolean(renamingTabId)}
            className="flex shrink-0 items-center gap-1 whitespace-nowrap rounded px-3 py-2 text-sm text-primary hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-50"
            title={`Duplica ${activeTab.titolo}`}
          >
            <Copy size={14} aria-hidden="true" /> Duplica tab
          </button>
        )}
      </div>

      {/* Grid del tab attivo */}
      <div ref={gridContainerRef} className="w-full min-w-0">
        {currentLayout.length === 0 ? (
          <div className="bg-white rounded-xl shadow p-12 text-center">
            <p className="text-gray-400 mb-4">Nessun widget in questo tab. Aggiungine uno per iniziare!</p>
            <button onClick={() => { setEditMode(true); setShowAddWidget(true) }} className="bg-primary text-white px-4 py-2 rounded-lg hover:bg-primary-light">
              Aggiungi primo widget
            </button>
          </div>
        ) : gridWidth > 0 ? (
          <GridLayout
            key={activeTabId}
            className="layout"
            layout={gridLayout}
            cols={12}
            rowHeight={50}
            width={gridWidth}
            onLayoutChange={onLayoutChange}
            isDraggable={editMode}
            isResizable={editMode}
            draggableCancel=".widget-action-btn, .meeting-timer-controls, .meeting-bi-controls, .meeting-excel-controls, .calendario-eventi-controls, .errori-manodopera-controls"
          >
            {currentLayout.map(widget => (
              <div key={widget.widget_id} className="relative">
                {editMode && (
                  <div className="absolute top-1 right-1 z-20 flex gap-1 widget-action-btn">
                    <button
                      type="button"
                      onMouseDown={(e) => e.stopPropagation()}
                      onTouchStart={(e) => e.stopPropagation()}
                      onClick={(e) => { e.stopPropagation(); setMemoError(''); setEditingWidget(widget) }}
                      className="widget-action-btn bg-blue-500 text-white rounded p-1 hover:bg-blue-600 cursor-pointer shadow"
                    >
                      <Settings size={12} />
                    </button>
                    <button
                      type="button"
                      onMouseDown={(e) => e.stopPropagation()}
                      onTouchStart={(e) => e.stopPropagation()}
                      onClick={(e) => { e.stopPropagation(); removeWidget(widget.widget_id) }}
                      className="widget-action-btn bg-red-500 text-white rounded p-1 hover:bg-red-600 cursor-pointer shadow"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                )}
                {renderWidget(widget)}
              </div>
            ))}
          </GridLayout>
        ) : null}

      </div>
      {/* Modal Add Widget */}
      {showAddWidget && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl w-full max-w-md p-6">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-lg font-bold">Aggiungi Widget</h2>
              <button onClick={() => setShowAddWidget(false)}><X size={20} /></button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              {WIDGET_TYPES.map(w => (
                <button
                  key={w.id}
                  onClick={() => addWidget(w.id)}
                  className="border-2 border-gray-200 hover:border-primary rounded-lg p-4 text-center transition-colors"
                >
                  <div className="text-lg font-bold mb-2">{w.icon}</div>
                  <div className="text-sm font-medium">{w.label}</div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Modal Edit Widget */}
      {editingWidget && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6">
            <div className="flex justify-between items-center mb-4 sticky top-0 bg-white">
              <h2 className="text-lg font-bold">Configura Widget</h2>
              <button type="button" disabled={savingMemo} aria-label="Chiudi configurazione" onClick={() => setEditingWidget(null)}><X size={20} /></button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="block text-sm font-medium mb-1">Titolo</label>
                <input
                  value={editingWidget.config.titolo || ''}
                  onChange={(e) => {
                    if (editingWidget.tipo !== 'text_block') updateWidgetConfig(editingWidget.widget_id, { titolo: e.target.value })
                    setEditingWidget({ ...editingWidget, config: { ...editingWidget.config, titolo: e.target.value } })
                  }}
                  className="w-full border rounded-lg px-3 py-2"
                />
              </div>
              {editingWidget.tipo === 'kpi_card' && (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-sm font-medium mb-1">Valore</label>
                      <input
                        value={editingWidget.config.valore || ''}
                        onChange={(e) => {
                          updateWidgetConfig(editingWidget.widget_id, { valore: e.target.value })
                          setEditingWidget({ ...editingWidget, config: { ...editingWidget.config, valore: e.target.value } })
                        }}
                        className="w-full border rounded-lg px-3 py-2"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium mb-1">Unita</label>
                      <input
                        value={editingWidget.config.unita || ''}
                        onChange={(e) => {
                          updateWidgetConfig(editingWidget.widget_id, { unita: e.target.value })
                          setEditingWidget({ ...editingWidget, config: { ...editingWidget.config, unita: e.target.value } })
                        }}
                        className="w-full border rounded-lg px-3 py-2"
                        placeholder="%, EUR, ..."
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-1">Target</label>
                    <input
                      value={editingWidget.config.target || ''}
                      onChange={(e) => {
                        updateWidgetConfig(editingWidget.widget_id, { target: e.target.value })
                        setEditingWidget({ ...editingWidget, config: { ...editingWidget.config, target: e.target.value } })
                      }}
                      className="w-full border rounded-lg px-3 py-2"
                    />
                  </div>
                </>
              )}
              {editingWidget.tipo === 'text_block' && (
                <div>
                  <label className="block text-sm font-medium mb-1">Contenuto</label>
                  <textarea
                    rows={6}
                    value={editingWidget.config.contenuto || ''}
                    onChange={(e) => {
                      setEditingWidget({ ...editingWidget, config: { ...editingWidget.config, contenuto: e.target.value } })
                    }}
                    className="w-full border rounded-lg px-3 py-2"
                  />
                </div>
              )}
              {editingWidget.tipo === 'timer' && (
                <div className="space-y-3">
                  <label className="block text-sm font-medium">
                    Durata in minuti
                    <input type="number" min="0.0167" max="1440" step="any" inputMode="decimal" defaultValue={timerMinutes(editingWidget.config.timerSeconds)}
                      onBlur={event => {
                        const timerSecondsValue = timerSecondsFromMinutes(event.target.value, editingWidget.config.timerSeconds)
                        event.target.value = timerMinutes(timerSecondsValue)
                        updateWidgetConfig(editingWidget.widget_id, { timerSeconds: timerSecondsValue })
                        setEditingWidget(previous => previous?.widget_id === editingWidget.widget_id
                          ? { ...previous, config: { ...previous.config, timerSeconds: timerSecondsValue } }
                          : previous)
                      }} className="mt-1 w-full rounded-lg border px-3 py-2" />
                  </label>
                  <label className="block text-sm font-medium">
                    Scaletta:
                    <textarea
                      rows={3}
                      maxLength={500}
                      value={editingWidget.config.timerAgenda || ''}
                      onChange={event => {
                        const timerAgenda = event.target.value
                        updateWidgetConfig(editingWidget.widget_id, { timerAgenda })
                        setEditingWidget(previous => ({ ...previous, config: { ...previous.config, timerAgenda } }))
                      }}
                      className="mt-1 w-full rounded-lg border px-3 py-2"
                    />
                  </label>
                  <label className="block text-sm font-medium">
                    Messaggio a fine tempo
                    <input maxLength={120} defaultValue={editingWidget.config.timerMessage || ''}
                      onChange={event => updateWidgetConfig(editingWidget.widget_id, { timerMessage: event.target.value })}
                      className="mt-1 w-full rounded-lg border px-3 py-2" />
                  </label>
                </div>
              )}
              {editingWidget.tipo === 'bi_embed' && (
                <div>
                  <label className="block text-sm font-medium mb-1">URL Embed (Power BI / link)</label>
                  <input
                    value={editingWidget.config.url || ''}
                    onChange={(e) => {
                      updateWidgetConfig(editingWidget.widget_id, { url: e.target.value })
                      setEditingWidget({ ...editingWidget, config: { ...editingWidget.config, url: e.target.value } })
                    }}
                    className="w-full border rounded-lg px-3 py-2"
                    placeholder="https://app.powerbi.com/view?r=..."
                  />
                  <p className="text-xs text-gray-500 mt-1">
                    Da Power BI: File &rarr; Embed report &rarr; copia URL
                  </p>
                </div>
              )}
              {editingWidget.tipo === 'calendario_eventi' && (() => {
                const cfg = { ...CALENDARIO_DEFAULTS, ...editingWidget.config }
                const setCfg = patch => {
                  updateWidgetConfig(editingWidget.widget_id, patch)
                  setEditingWidget(previous => ({ ...previous, config: { ...previous.config, ...patch } }))
                }
                return (
                  <div className="space-y-3">
                    <div className="grid gap-3 sm:grid-cols-2">
                      <label className="block text-sm font-medium">
                        Fonte dati
                        <select value={cfg.fonte || FONTI_CALENDARIO[0].id} onChange={e => setCfg({ fonte: e.target.value })} className="mt-1 w-full rounded-lg border px-3 py-2">
                          {FONTI_CALENDARIO.map(f => <option key={f.id} value={f.id}>{f.label}</option>)}
                        </select>
                      </label>
                      <label className="block text-sm font-medium">
                        Reparto predefinito
                        <input value={cfg.filterReparto || ''} onChange={e => setCfg({ filterReparto: e.target.value })} placeholder="Vuoto = tutti" className="mt-1 w-full rounded-lg border px-3 py-2" />
                      </label>
                    </div>
                    <div>
                      <p className="mb-1 text-sm font-medium">Colori</p>
                      <div className="grid gap-2 sm:grid-cols-3">
                        {[
                          ['coloreVuoto', 'Giorni passati senza eventi'],
                          ['coloreEventi', 'Giorni con eventi'],
                          ['coloreSoglia', 'Soglia superata'],
                        ].map(([key, label]) => (
                          <label key={key} className="flex items-center gap-2 rounded-lg border px-2 py-1.5 text-xs">
                            <input type="color" value={cfg[key]} onChange={e => setCfg({ [key]: e.target.value })} className="h-7 w-9 shrink-0 cursor-pointer border-0 bg-transparent p-0" />
                            {label}
                          </label>
                        ))}
                      </div>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <label className="block text-sm font-medium">
                        Soglia: eventi nel giorno
                        <input type="number" min="1" max="99" step="1" value={cfg.soglia} onChange={e => {
                          const n = Math.round(Number(e.target.value))
                          if (Number.isFinite(n) && n >= 1 && n <= 99) setCfg({ soglia: n })
                        }} className="mt-1 w-full rounded-lg border px-3 py-2" />
                      </label>
                      <label className="flex items-center gap-2 self-end pb-2 text-sm">
                        <input type="checkbox" checked={cfg.evidenziaGravi !== false} onChange={e => setCfg({ evidenziaGravi: e.target.checked })} />
                        Colore soglia anche con gravità Alta o Critica
                      </label>
                    </div>
                  </div>
                )
              })()}
              {editingWidget.tipo === 'action_plan' && (
                <>
                  <div>
                    <label className="block text-sm font-medium mb-1">Reparto predefinito</label>
                    <input
                      value={editingWidget.config.filterReparto || ''}
                      onChange={(e) => {
                        updateWidgetConfig(editingWidget.widget_id, { filterReparto: e.target.value })
                        setEditingWidget({ ...editingWidget, config: { ...editingWidget.config, filterReparto: e.target.value } })
                      }}
                      className="w-full border rounded-lg px-3 py-2"
                      placeholder="Lascia vuoto per tutti"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-1">Filtra per Stato</label>
                    <select
                      value={editingWidget.config.filterStato || ''}
                      onChange={(e) => {
                        updateWidgetConfig(editingWidget.widget_id, { filterStato: e.target.value })
                        setEditingWidget({ ...editingWidget, config: { ...editingWidget.config, filterStato: e.target.value } })
                      }}
                      className="w-full border rounded-lg px-3 py-2"
                    >
                      <option value="">Tutti</option>
                      <option>Da Fare</option>
                      <option>In Corso</option>
                      <option>Completato</option>
                    </select>
                  </div>
                </>
              )}
              {editingWidget.tipo === 'table' && (
                <TableEditor
                  config={editingWidget.config}
                  onChange={(newConfig) => {
                    updateWidgetConfig(editingWidget.widget_id, newConfig)
                    setEditingWidget({ ...editingWidget, config: { ...editingWidget.config, ...newConfig } })
                  }}
                />
              )}
              {editingWidget.tipo === 'excel_link' && editingWidget.config.excelMode === 'embed' && (
                <div className="space-y-3">
                  <label className="block text-sm font-medium">
                    Codice o URL di incorporamento Excel
                    <textarea
                      rows={4}
                      value={editingWidget.config.excelEmbedSource || ''}
                      onChange={event => {
                        const value = event.target.value
                        setEditingWidget(previous => ({ ...previous, config: { ...previous.config, excelEmbedSource: value } }))
                        updateWidgetConfig(editingWidget.widget_id, { excelEmbedSource: excelEmbedSource(value) })
                      }}
                      className="mt-1 w-full rounded-lg border px-3 py-2 text-sm"
                    />
                  </label>
                  {editingWidget.config.excelEmbedSource && !excelEmbedSource(editingWidget.config.excelEmbedSource) && (
                    <p role="status" className="text-sm text-red-700">Usa il codice di incorporamento Excel di SharePoint aziendale.</p>
                  )}
                  <label className="block text-sm font-medium">
                    Link al file per Apri in Excel (facoltativo)
                    <input
                      type="url"
                      value={editingWidget.config.excelOpenUrl || ''}
                      onChange={event => {
                        const value = event.target.value
                        setEditingWidget(previous => ({ ...previous, config: { ...previous.config, excelOpenUrl: value } }))
                        updateWidgetConfig(editingWidget.widget_id, { excelOpenUrl: excelSharePointUrl(value)?.href || '' })
                      }}
                      className="mt-1 w-full rounded-lg border px-3 py-2 text-sm"
                    />
                  </label>
                  {editingWidget.config.excelOpenUrl && !excelSharePointUrl(editingWidget.config.excelOpenUrl) && (
                    <p role="status" className="text-sm text-red-700">Usa il link HTTPS al file su SharePoint aziendale.</p>
                  )}
                </div>
              )}
              {editingWidget.tipo === 'excel_link' && editingWidget.config.excelMode !== 'embed' && (
                <div>
                  <label className="block text-sm font-medium mb-1">Link (uno per riga: etichetta | URL)</label>
                  <textarea
                    rows={5}
                    value={(editingWidget.config.links || []).map(l => `${l.label || ''} | ${l.url || ''}`).join('\n')}
                    onChange={(e) => {
                      const links = e.target.value.split('\n').filter(l => l.trim()).map(l => {
                        const parts = l.split('|').map(s => s.trim())
                        return { label: parts[0], url: parts[1] || parts[0] }
                      })
                      updateWidgetConfig(editingWidget.widget_id, { links })
                      setEditingWidget({ ...editingWidget, config: { ...editingWidget.config, links } })
                    }}
                    className="w-full border rounded-lg px-3 py-2 font-mono text-sm"
                    placeholder={"Report Production | https://sharepoint.com/...\nOPL Linea 1 | \\\\server\\opl.xlsx"}
                  />
                </div>
              )}
              {editingWidget.tipo === 'text_block' ? (
                <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
                  {memoError && <p role="alert" className="mr-auto text-sm text-red-700">{memoError}</p>}
                  <button type="button" disabled={savingMemo} onClick={() => setEditingWidget(null)} className="rounded-lg border px-4 py-2 text-sm">Annulla</button>
                  <button type="button" disabled={savingMemo || saving} onClick={async () => {
                    if (await saveMemo(editingWidget.widget_id, editingWidget.config)) setEditingWidget(null)
                  }} className="rounded-lg bg-primary px-4 py-2 text-sm text-white disabled:opacity-50">{savingMemo ? 'Salvataggio...' : 'Salva'}</button>
                </div>
              ) : (
                <button onClick={() => setEditingWidget(null)} className="mt-4 w-full rounded-lg bg-primary py-2 text-white">Chiudi</button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
