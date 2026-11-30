import { createPortal } from 'react-dom'
import { useState, useEffect, useRef } from 'react'
import api from '../../services/api'
import { Plus } from 'lucide-react'
import { useAllConfigurations } from '../../hooks/useConfigurations'
import ActionPlanFormShared from '../ActionPlanFormShared'
import ActionPlanDetailPanel from '../ActionPlanDetailPanel'
import ActionPlanViews, { ActionPlanViewSwitch } from '../ActionPlanViews'

export default function ActionPlanWidget({ filterReparto, filterStato, dashboardId, dashboardName, title = "Action Plan", meetingWidgetId, editMode = false }) {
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
    if (filterStato) params.append('stato', filterStato)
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

  // Prefilled parent per il form (dashboard / meeting)
  const prefilledParent = dashboardId ? {
    parent_type: 'dashboard',
    parent_id: dashboardId,
    parent_label: dashboardName,
    dashboard_id: dashboardId,
  } : null

  // Statistiche
  const counts = {
    totale: plans.length,
    overdue: plans.filter(p => p.stato_visuale === 'In Ritardo').length,
  }

  return (
    <div className="bg-white rounded-xl shadow p-3 h-full flex flex-col overflow-hidden">
      {/* Header compatto */}
      <div className={`flex justify-between items-center gap-2 mb-2 border-b pb-2 ${filtroMeeting ? 'flex-wrap' : ''} ${filtroMeeting && editMode ? 'pr-14' : ''}`}>
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <h3 className="font-bold text-gray-800 text-sm truncate">{title}</h3>
          {(!filtroMeeting || (!loading && !loadError)) && <span className="text-xs text-gray-500">({counts.totale})</span>}
          {(!filtroMeeting || (!loading && !loadError)) && counts.overdue > 0 && (
            <span className="text-xs bg-red-100 text-red-700 px-1.5 rounded font-bold">
              {counts.overdue} in ritardo
            </span>
          )}
        </div>
        <div className={filtroMeeting ? 'widget-action-btn ml-auto flex min-w-0 flex-wrap items-center justify-end gap-2' : 'flex shrink-0 items-center gap-2'} onMouseDown={(e) => e.stopPropagation()}>
          {filtroMeeting && (
              <>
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

      {/* Body */}
      <div className="overflow-y-auto flex-1">
        {loading ? (
          <div className="text-center text-gray-400 py-4 text-xs">Caricamento...</div>
        ) : loadError ? (
            <div role="alert" className="py-4 text-center text-xs text-red-700">
              Action Plan non caricati. <button type="button" className="widget-action-btn underline" onClick={load}>Riprova</button>
            </div>
          ) : (
            <ActionPlanViews
            plans={plans}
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
            emptyMessage={filtroMeeting && reparto ? 'Nessun Action Plan per questo reparto nel meeting' : 'Nessun action plan in questo meeting'}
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
