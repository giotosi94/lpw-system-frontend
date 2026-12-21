import MpInfoPanel from '../components/pillar/MpInfoPanel'
import { useState, useEffect, useRef } from 'react'
import { useParams, useNavigate, Link, useSearchParams } from 'react-router-dom'
import api from '../services/api'
import { useAllConfigurations } from '../hooks/useConfigurations'
import { ArrowLeft, User, Calendar, Users, Edit2, Plus, Trash2, ClipboardList, Link2, AlertCircle, CheckSquare, Bug, TrendingUp, Shield, Wrench, X, ChevronDown } from 'lucide-react'
import ActionPlanFormShared from '../components/ActionPlanFormShared'
import ActionPlanDetailPanel from '../components/ActionPlanDetailPanel'
import ActionPlanViews, { getActionPlanOrigin } from '../components/ActionPlanViews'
import { ActionPlanStateChoices, normalizeActionPlanStates } from '../components/widgets/ActionPlanWidget'
import PresenzeWidget from '../components/widgets/PresenzeWidget'
import ParetoChart from '../components/pillar/ParetoChart'
import BridgeChart from '../components/pillar/BridgeChart'
import CloseTheLoopChart from '../components/pillar/CloseTheLoopChart'
import SkillMatrixTab from '../components/pillar/SkillMatrixTab'
import UserInitials from '../components/UserInitials'
import KaizenGantMasterPlan from '../components/kaizen/KaizenGantMasterPlan'
import StoricoAnalisiModal from '../components/pillar/StoricoAnalisiModal'
import HoshinKpiTab from '../components/pillar/HoshinKpiTab'
import PillarKpiTable from '../components/pillar/PillarKpiTable'

function readableColor(value) {
  const match = /^#?([0-9a-f]{6})$/i.exec(String(value || '').trim())
  if (!match) return '#4b5563'
  const [r, g, b] = [0, 2, 4].map(index => parseInt(match[1].slice(index, index + 2), 16) / 255)
  const channel = v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
  const luminance = 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b)
  return luminance > 0.45 ? '#4b5563' : `#${match[1]}`
}

export default function PillarDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const [pillar, setPillar] = useState(null)
  const [stats, setStats] = useState(null)
  const [kaizens, setKaizens] = useState([])
  const [actionPlans, setActionPlans] = useState([])
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState(() => searchParams.get('tab') || 'anagrafica')

  useEffect(() => { loadAll() }, [id])

  async function loadAll() {
    setLoading(true)
    try {
      const [pillarRes, statsRes, kaizensRes, apsRes] = await Promise.all([
        api.get(`/pillars/${id}`),
        api.get(`/pillars/${id}/stats`),
        api.get(`/pillars/${id}/kaizens`),
        api.get(`/action-plans/?pillar_id=${id}`),
      ])
      setPillar(pillarRes.data)
      setStats(statsRes.data)
      setKaizens(kaizensRes.data || [])
      setActionPlans(apsRes.data || [])
    } catch (err) {
      console.error(err)
      alert('Errore caricamento pillar')
    } finally {
      setLoading(false)
    }
  }

  if (loading) return <div className="lpw-card p-12 text-center text-gray-400">Caricamento pillar...</div>
  if (!pillar) {
    return (
      <div className="lpw-card p-12 text-center">
        <h3 className="font-semibold mb-2">Pillar non trovato</h3>
        <button onClick={() => navigate('/pillars')} className="text-primary hover:underline">← Torna ai Pillars</button>
      </div>
    )
  }

  const color = readableColor(pillar.color)
  const stepsCompleted = stats?.steps_completed || 0
  const stepsTotal = stats?.steps_total || 5

  const tabs = [
    { id: 'anagrafica', label: 'Anagrafica' },
    { id: 'kaizen', label: 'Kaizen' },
    { id: 'action_plan', label: 'Action Plan' },
    { id: 'skill_matrix', label: 'Skill Matrix' },
    ...(pillar.kpi_management_enabled !== false ? [{ id: 'kpi', label: `5 Step KPI (${stepsCompleted}/${stepsTotal})` }] : []),
    ...(pillar.mp_info_enabled ? [{ id: 'mp_info', label: 'MP Info' }] : []),
    { id: 'hoshin', label: 'KPI Hoshin' },
    { id: 'kpi_kai', label: 'KPI / KAI' },
    { id: 'maturity', label: 'Maturity Grid' },
  ]

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 text-sm text-gray-500">
        <button onClick={() => navigate('/pillars')} className="flex items-center gap-1 hover:text-primary">
          <ArrowLeft size={16} /> Pillars
        </button>
        <span>/</span>
        <span className="font-medium text-gray-700">{pillar.sigla}</span>
      </div>

      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-warm-border pb-4">
        <div className="flex items-center gap-4 min-w-0 flex-1">
          {pillar.icon_image && <img src={pillar.icon_image} alt="" className="h-14 w-14 shrink-0 object-contain" onError={event => { event.currentTarget.style.display = 'none' }} />}
          <h1 className="text-2xl font-bold text-gray-900 break-words min-w-0">{pillar.sigla} · {pillar.label}</h1>
        </div>
        <button type="button" onClick={() => navigate('/settings')} className="rounded-lg border border-warm-border bg-surface px-3 py-2 text-sm font-medium text-gray-700 hover:bg-white">Modifica pilastro</button>
      </header>

      <div className="flex gap-1 border-b border-warm-border overflow-x-auto">
        {tabs.map(tab => (
          <button key={tab.id} onClick={() => setActiveTab(tab.id)} aria-current={activeTab === tab.id ? 'page' : undefined} className={`px-4 py-2.5 text-sm whitespace-nowrap transition-colors border-b-[3px] -mb-px ${activeTab === tab.id ? 'border-gold text-primary font-semibold' : 'border-transparent text-gray-500 hover:text-primary'}`}>
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'mp_info' && pillar.mp_info_enabled && <MpInfoPanel pillar={pillar} />}
      {activeTab === 'anagrafica' && <AnagraficaTab key={pillar._id} pillar={pillar} color={color} onSaved={loadAll} />}
      {activeTab === 'kpi' && pillar.kpi_management_enabled !== false && <KpiManagementTab pillar={pillar} color={color} onSaved={loadAll} />}
      {activeTab === 'kpi_kai' && <PillarKpiTable key={pillar._id} pillar={pillar} />}
      {activeTab === 'hoshin' && <HoshinKpiTab pillar={pillar} focusId={searchParams.get('kpi')} />}
      {activeTab === 'masterplan' && <MasterPlanTab pillar={pillar} />}
      {activeTab === 'kaizen' && <KaizenList kaizens={kaizens} pillar={pillar} />}
      {activeTab === 'action_plan' && <ActionPlanTab key={pillar._id} actionPlans={actionPlans} pillar={pillar} color={color} onReload={loadAll} />}
      {activeTab === 'skill_matrix' && <SkillMatrixTab pillar={pillar} color={color} />}
      {activeTab === 'maturity' && <MaturityPlaceholder color={color} />}
    </div>
  )
}

function readPillarStates(key) {
  try {
    const value = JSON.parse(window.localStorage.getItem(key))
    return Array.isArray(value) ? normalizeActionPlanStates(value) : []
  } catch {
    return []
  }
}

function ActionPlanTab({ actionPlans: allActionPlans, pillar, color, onReload }) {
  const actionPlans = allActionPlans.filter(ap => getActionPlanOrigin(ap) !== 'kaizen')
  const [showForm, setShowForm] = useState(false)
  const [editingAP, setEditingAP] = useState(null)
  const [selectedAP, setSelectedAP] = useState(null)
  const { configs } = useAllConfigurations()
  const statiConfig = configs.stato_ap || []
  const statiKey = `lpw:pillar:action-plan:stati:${pillar._id}`
  const [statiSelezionati, setStatiSelezionati] = useState(() => readPillarStates(statiKey))
  const statiDialog = useRef(null)

  function scegliStati(states) {
    const value = normalizeActionPlanStates(states)
    setStatiSelezionati(value)
    try {
      if (value.length) window.localStorage.setItem(statiKey, JSON.stringify(value))
      else window.localStorage.removeItem(statiKey)
    } catch {
      return
    }
  }

  function usaStatiPredefiniti() {
    scegliStati([])
  }

  const prefilledPillar = {
    parent_type: 'pillar',
    parent_id: pillar._id,
    parent_label: pillar.sigla,
    pillar_id: pillar._id,
  }

  function handleSaved() {
    setShowForm(false)
    setEditingAP(null)
    onReload()
  }

  async function changeStato(ap, nuovoStato) {
    try {
      await api.patch(`/action-plans/${ap._id}/stato`, { stato: nuovoStato })
      onReload()
    } catch (err) {
      alert('Errore: ' + (err.response?.data?.detail || err.message))
    }
  }

  async function unlinkAP(ap) {
    if (!confirm(`Scollegare ${ap.numero} dal Pillar ${pillar.sigla}?\nL'AP rimane nel sistema ma non sarà più collegato a questo Pillar.`)) return
    try {
      await api.put(`/action-plans/${ap._id}`, {
        parent_type: 'standalone',
        parent_id: null,
        parent_label: null,
        pillar_id: null,
      })
      onReload()
    } catch (err) {
      alert('Errore: ' + (err.response?.data?.detail || err.message))
    }
  }

  async function deleteAP(ap) {
    if (!confirm(`ELIMINA ${ap.numero}?\n\nQuesto rimuove l'Action Plan in modo permanente.`)) return
    try {
      await api.delete(`/action-plans/${ap._id}`)
      onReload()
    } catch (err) {
      alert('Errore: ' + (err.response?.data?.detail || err.message))
    }
  }

  async function cancelAP(plan) {
    const reason = prompt(
      `Annullare l'Action Plan "${plan.numero} - ${plan.titolo}"?\n\nInserisci il motivo (obbligatorio):`
    )
    if (!reason || !reason.trim()) return
    try {
      await api.post(`/action-plans/${plan._id}/cancel`, {
        reason: reason.trim(),
        user: 'Default User',
      })
      onReload()
    } catch (err) {
      alert('Errore annullamento: ' + (err.response?.data?.detail || err.message))
    }
  }

  async function restoreAP(plan) {
    if (!confirm(`Ripristinare l'Action Plan "${plan.numero}"?`)) return
    try {
      await api.post(`/action-plans/${plan._id}/restore`)
      onReload()
    } catch (err) {
      alert('Errore ripristino: ' + (err.response?.data?.detail || err.message))
    }
  }

  const statiSet = new Set(statiSelezionati)
  const actionPlansFiltrati = statiSelezionati.length
    ? actionPlans.filter(ap => statiSet.has(String(ap.stato || '').trim()))
    : actionPlans

  return (
    <div className="space-y-4">
      <div className="lpw-card p-4">
        <div className="flex justify-between items-center gap-3 mb-3">
          <h3 className="lpw-section-title flex-1">
            Action Plan collegati a {pillar.sigla}
          </h3>
          <button
            onClick={() => { setEditingAP(null); setShowForm(true) }}
            className="text-white px-4 py-2 rounded-lg flex items-center gap-2 text-sm font-medium hover:opacity-90"
            style={{ backgroundColor: color }}
          >
            <Plus size={16} /> Nuovo Action Plan
          </button>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            aria-haspopup="dialog"
            onClick={() => statiDialog.current?.showModal()}
            className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-warm-border bg-white px-3 py-1.5 text-sm text-gray-800 hover:bg-gray-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
          >
            Stati{statiSelezionati.length ? ` (${statiSelezionati.length})` : ''}
            <ChevronDown size={14} aria-hidden="true" />
          </button>
          <dialog ref={statiDialog} aria-label="Filtro stati Action Plan" className="m-auto max-h-[85vh] w-[calc(100%-2rem)] max-w-xs overflow-auto rounded-xl bg-white p-3 text-gray-900 shadow-xl backdrop:bg-black/30">
            <ActionPlanStateChoices value={statiSelezionati} observed={actionPlans.map(ap => ap.stato)} onChange={scegliStati} />
            <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
              {statiSelezionati.length > 0 && <button type="button" className="rounded border px-2 py-1 text-xs" onClick={usaStatiPredefiniti}>Usa predefiniti</button>}
              <button type="button" className="rounded bg-primary px-2 py-1 text-xs text-white" onClick={() => statiDialog.current?.close()}>Chiudi</button>
            </div>
          </dialog>
        </div>
      </div>

      <ActionPlanViews
        plans={actionPlansFiltrati}
        statiConfig={statiConfig}
        onSelectAP={setSelectedAP}
        onEditAP={(p) => { setEditingAP(p); setShowForm(true) }}
        onDeleteAP={deleteAP}
        onUnlinkAP={unlinkAP}
        onChangeStato={changeStato}
        unlinkLabel="Scollega dal Pillar"
        showCollegato={false}
        showStepGant={false}
        showKanban={true}
        showCalendar={true}
        defaultView="list"
        emptyMessage={
          actionPlans.length === 0
            ? 'Nessun Action Plan collegato a questo pillar'
            : 'Nessun risultato per i filtri impostati'
        }
        emptyAction={
          actionPlans.length === 0
            ? { label: '+ Crea il primo Action Plan', onClick: () => { setEditingAP(null); setShowForm(true) } }
            : null
        }
      />

      {showForm && (
        <ActionPlanFormShared
          plan={editingAP}
          prefilledKaizen={null}
          prefilledParent={editingAP ? null : prefilledPillar}
          onClose={() => { setShowForm(false); setEditingAP(null) }}
          onSaved={handleSaved}
        />
      )}

      {selectedAP && (
        <ActionPlanDetailPanel
          plan={selectedAP}
          onClose={() => setSelectedAP(null)}
          onUpdated={onReload}
          onEdit={(p) => { setSelectedAP(null); setEditingAP(p); setShowForm(true) }}
          onCancel={async (p) => { await cancelAP(p); setSelectedAP(null) }}
          onRestore={async (p) => { await restoreAP(p); setSelectedAP(null) }}
          onDelete={async (apId) => { await deleteAP({ _id: apId, numero: selectedAP.numero }); setSelectedAP(null) }}
        />
      )}
    </div>
  )
}

function StatBlock({ label, value, color = 'gray' }) {
  const colors = { gray: 'text-gray-700', indigo: 'text-indigo-700', green: 'text-emerald-700', blue: 'text-blue-700', purple: 'text-purple-700', orange: 'text-orange-700' }
  return (
    <div className="text-center">
      <div className={`text-2xl font-bold ${colors[color]}`}>{value ?? '—'}</div>
      <div className="text-xs text-gray-500 uppercase">{label}</div>
    </div>
  )
}

function InfoRow({ label, value, mono = false }) {
  return (
    <div className="flex justify-between items-baseline">
      <span className="text-gray-500 text-xs uppercase">{label}</span>
      <span className={`font-medium ${mono ? 'font-mono' : ''}`}>{value}</span>
    </div>
  )
}

function AnagraficaTab({ pillar, color, onSaved }) {
  const [savingPresenze, setSavingPresenze] = useState(false)
  const [presenzeConfig, setPresenzeConfig] = useState(pillar.presenze_config || {})

  useEffect(() => {
    setPresenzeConfig(pillar.presenze_config || {})
  }, [pillar.presenze_config])

  async function handlePresenzeChange(newConfig) {
    setPresenzeConfig(newConfig)
    setSavingPresenze(true)
    try {
      const res = await api.put(`/pillars/${pillar._id}`, {
        presenze_config: newConfig,
      })
      console.log('Salvato presenze_config:', res.data?.presenze_config)
    } catch (err) {
      console.error('Errore salvataggio presenze:', err)
      alert('Errore salvataggio: ' + (err.response?.data?.detail || err.message))
    } finally {
      setSavingPresenze(false)
    }
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="lpw-card p-6">
          <h3 className="lpw-section-title mb-4">Informazioni Pillar</h3>
          <div className="space-y-3 text-sm">
            <InfoRow label="Anno di riferimento" value={pillar.anno || '—'} />
            {pillar.descrizione && (
              <div>
                <div className="text-gray-500 text-xs uppercase mb-1">Descrizione</div>
                <div className="bg-gray-50 p-3 rounded text-sm">{pillar.descrizione}</div>
              </div>
            )}
          </div>
        </div>

        <div className="lpw-card p-6">
          <h3 className="lpw-section-title mb-4">Team del Pillar</h3>
          <div className="space-y-3">
            {pillar.leader && (
              <div className="bg-amber-50 border-l-4 border-gold p-3 rounded-lg">
                <div className="text-xs text-amber-800 font-bold uppercase mb-1">Pillar Leader</div>
                <div className="font-semibold text-gray-800">{pillar.leader}</div>
              </div>
            )}
            {pillar.members?.length > 0 ? (
              <div>
                <div className="text-xs text-gray-500 uppercase font-medium mb-2">Membri del Team ({pillar.members.length})</div>
                <div className="space-y-1">
                  {pillar.members.map((m, i) => (
                    <div key={i} className="flex items-center gap-2 p-2 bg-gray-50 rounded text-sm">
                      <User size={14} className="text-gray-400" />{m}
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="text-sm text-gray-400 italic text-center py-4">Nessun membro nel team</div>
            )}
          </div>
        </div>
      </div>

      {pillar.note && (
        <div className="lpw-card p-6">
          <h3 className="lpw-section-title mb-3">Note</h3>
          <div className="bg-gray-50 p-4 rounded text-sm whitespace-pre-wrap">{pillar.note}</div>
        </div>
      )}

      <MasterPlanTab pillar={pillar} />

      <div className="lpw-card p-6">
        <div className="flex items-center justify-between mb-3">
          <h3 className="lpw-section-title flex-1">Calendario Presenze riunioni Pillar</h3>
          {savingPresenze && <span className="text-xs text-blue-600">Salvataggio...</span>}
        </div>
        <div style={{ minHeight: '300px' }}>
          <PresenzeWidget
            config={presenzeConfig}
            editMode={true}
            onChange={handlePresenzeChange}
          />
        </div>
      </div>
    </div>
  )
}

const UNITS = [
  { value: '%', label: '% (percentuale)' },
  { value: 'nr', label: 'nr (numero/pezzi)' },
  { value: '€', label: '€ (euro/saving)' },
  { value: 'min', label: 'min (minuti)' },
  { value: 'h', label: 'h (ore)' },
  { value: 'kg', label: 'kg (peso)' },
]

const KPI_STEPS = [
  { id: 'step1_kpi_definition', num: 1, title: 'KPI / KMI Definition', desc: 'Definisci il KPI principale del Pillar' },
  { id: 'step2_pareto_analysis', num: 2, title: 'Pareto Analysis & Loss Identification', desc: 'Identifica e prioritizza le perdite' },
  { id: 'step3_target_definition', num: 3, title: 'Project Planning & Assignment', desc: 'Pianifica progetti per chiudere il gap' },
  { id: 'step4_implementation', num: 4, title: 'Project Implementation', desc: 'Esegui e monitora i progetti' },
  { id: 'step5_close_the_loop', num: 5, title: 'Gap Analysis & Close the Loop', desc: 'Bridge chart target vs actual' },
]

const PROGETTO_STATUS = [
  { value: 'planned', label: 'Planned', color: 'bg-gray-100 text-gray-700 border-gray-300' },
  { value: 'in_progress', label: 'In Progress', color: 'bg-yellow-100 text-yellow-700 border-yellow-400' },
  { value: 'done', label: 'Done', color: 'bg-green-100 text-green-700 border-green-400' },
  { value: 'cancelled', label: 'Cancelled', color: 'bg-red-100 text-red-700 border-red-300' },
]

const ACTUAL_STATUS = [
  { value: 'not_started', label: 'Not started', color: 'bg-gray-100 text-gray-700 border-gray-300' },
  { value: 'in_progress', label: 'In Progress', color: 'bg-yellow-100 text-yellow-700 border-yellow-400' },
  { value: 'done', label: 'Done', color: 'bg-green-100 text-green-700 border-green-400' },
  { value: 'blocked', label: 'Blocked', color: 'bg-orange-100 text-orange-700 border-orange-300' },
  { value: 'cancelled', label: 'Cancelled', color: 'bg-red-100 text-red-700 border-red-300' },
]

function KpiManagementTab({ pillar, color, onSaved }) {
  const [analyses, setAnalyses] = useState([])
  const [activeAnalysisId, setActiveAnalysisId] = useState(null)
  const [stepsData, setStepsData] = useState({})
  const [expandedStep, setExpandedStep] = useState(KPI_STEPS[0].id)
  const [saving, setSaving] = useState(false)
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false)
  const [lastSaved, setLastSaved] = useState(null)
  const [loadingAnalyses, setLoadingAnalyses] = useState(true)

  const [showNewModal, setShowNewModal] = useState(false)
  const [showHistoryModal, setShowHistoryModal] = useState(false)
  const [newLabel, setNewLabel] = useState('')

  const dataRef = useRef(stepsData)
  const activeIdRef = useRef(activeAnalysisId)
  useEffect(() => { dataRef.current = stepsData }, [stepsData])
  useEffect(() => { activeIdRef.current = activeAnalysisId }, [activeAnalysisId])

  useEffect(() => { loadAnalyses() }, [pillar._id])

  async function loadAnalyses() {
    setLoadingAnalyses(true)
    try {
      const res = await api.get(`/pillars/${pillar._id}/analyses`)
      const list = res.data || []
      setAnalyses(list)
      const firstActive = list.find(a => a.status === 'active') || list[0]
      if (firstActive) {
        selectAnalysis(firstActive.id, list)
      } else {
        const newRes = await api.post(`/pillars/${pillar._id}/analyses`, {
          label: `Analisi ${new Date().getFullYear()}`,
        })
        const created = newRes.data
        setAnalyses([created])
        selectAnalysis(created.id, [created])
      }
    } catch (err) {
      console.error('Errore caricamento analisi:', err)
      alert('Errore caricamento analisi')
    } finally {
      setLoadingAnalyses(false)
    }
  }

  function selectAnalysis(analysisId, list = analyses) {
    const a = list.find(x => x.id === analysisId)
    if (!a) return
    setActiveAnalysisId(analysisId)
    const initial = {}
    KPI_STEPS.forEach(s => {
      initial[s.id] = a[s.id] || { completato: false, note: '' }
    })
    setStepsData(initial)
    setHasUnsavedChanges(false)
    setLastSaved(null)
  }

  async function doSave(silent = false) {
    const aid = activeIdRef.current
    if (!aid) return
    if (!silent) setSaving(true)
    try {
      await api.put(`/pillars/${pillar._id}/analyses/${aid}`, dataRef.current)
      if (!silent) { setLastSaved(new Date()); setHasUnsavedChanges(false) }
    } catch (err) {
      console.error(err)
      if (!silent) alert('Errore salvataggio: ' + (err.response?.data?.detail || err.message))
    } finally {
      if (!silent) setSaving(false)
    }
  }

  useEffect(() => {
    if (!activeAnalysisId) return
    const original = analyses.find(a => a.id === activeAnalysisId)
    if (!original) return
    const originalSteps = {}
    KPI_STEPS.forEach(s => {
      originalSteps[s.id] = original[s.id] || { completato: false, note: '' }
    })
    if (JSON.stringify(stepsData) === JSON.stringify(originalSteps)) return
    setHasUnsavedChanges(true)
    const timer = setTimeout(() => doSave(false), 700)
    return () => clearTimeout(timer)
  }, [stepsData])

  function updateStep(stepId, updates) {
    setStepsData(prev => ({
      ...prev,
      [stepId]: { ...prev[stepId], ...updates },
    }))
  }

  async function createNewAnalysis() {
    const label = newLabel.trim() || `Analisi ${new Date().toISOString().slice(0, 10)}`
    try {
      const res = await api.post(`/pillars/${pillar._id}/analyses`, { label })
      const created = res.data
      const newList = [...analyses, created]
      setAnalyses(newList)
      setShowNewModal(false)
      setNewLabel('')
      selectAnalysis(created.id, newList)
    } catch (err) {
      alert('Errore creazione: ' + (err.response?.data?.detail || err.message))
    }
  }

  async function archiveCurrent() {
    if (!activeAnalysisId) return
    const current = analyses.find(a => a.id === activeAnalysisId)
    if (!current) return
    if (!confirm(`Archiviare "${current.label}"?\nNon potrà più essere modificata, ma resta consultabile nello Storico.`)) return
    try {
      await api.post(`/pillars/${pillar._id}/analyses/${activeAnalysisId}/archive`)
      const res = await api.get(`/pillars/${pillar._id}/analyses`)
      const newList = res.data || []
      setAnalyses(newList)
      const firstActive = newList.find(a => a.status === 'active')
      if (firstActive) {
        selectAnalysis(firstActive.id, newList)
      } else {
        const cr = await api.post(`/pillars/${pillar._id}/analyses`, {
          label: `Analisi ${new Date().getFullYear()}`,
        })
        const updated = [...newList, cr.data]
        setAnalyses(updated)
        selectAnalysis(cr.data.id, updated)
      }
    } catch (err) {
      alert('Errore archivio: ' + (err.response?.data?.detail || err.message))
    }
  }

  async function restoreAnalysis(id) {
    try {
      await api.post(`/pillars/${pillar._id}/analyses/${id}/restore`)
      const res = await api.get(`/pillars/${pillar._id}/analyses`)
      setAnalyses(res.data || [])
    } catch (err) {
      alert('Errore ripristino: ' + (err.response?.data?.detail || err.message))
    }
  }

  function openFromHistory(id) {
    setShowHistoryModal(false)
    selectAnalysis(id)
  }

  async function deletePermanently(id) {
    if (!confirm('Eliminare definitivamente questa analisi? Non sarà più recuperabile.')) return
    try {
      await api.delete(`/pillars/${pillar._id}/analyses/${id}`)
      const res = await api.get(`/pillars/${pillar._id}/analyses`)
      const newList = res.data || []
      setAnalyses(newList)
      if (activeAnalysisId === id) {
        const firstActive = newList.find(a => a.status === 'active') || newList[0]
        if (firstActive) selectAnalysis(firstActive.id, newList)
      }
    } catch (err) {
      alert('Errore eliminazione: ' + (err.response?.data?.detail || err.message))
    }
  }

  if (loadingAnalyses) {
    return <div className="lpw-card p-12 text-center text-gray-400">Caricamento analisi...</div>
  }

  const currentAnalysis = analyses.find(a => a.id === activeAnalysisId)
  const isArchived = currentAnalysis?.status === 'archived'
  const activeAnalyses = analyses.filter(a => a.status === 'active')
  const archivedAnalyses = analyses.filter(a => a.status === 'archived')
  const completedCount = Object.values(stepsData).filter(s => s?.completato).length

  return (
    <div className="space-y-4">
      <div className="lpw-card p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex-1 min-w-[280px]">
            <label className="block text-xs font-bold uppercase text-gray-500 mb-1">Analisi attiva</label>
            <select
              value={activeAnalysisId || ''}
              onChange={(e) => selectAnalysis(e.target.value)}
              className="w-full border rounded-lg px-3 py-2 text-sm font-medium"
            >
              <optgroup label="Attive">
                {activeAnalyses.map(a => (
                  <option key={a.id} value={a.id}>{a.label}</option>
                ))}
              </optgroup>
              {archivedAnalyses.length > 0 && (
                <optgroup label="Archiviate">
                  {archivedAnalyses.map(a => (
                    <option key={a.id} value={a.id}>{a.label} (archiviata)</option>
                  ))}
                </optgroup>
              )}
            </select>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => { setNewLabel(''); setShowNewModal(true) }}
              className="px-3 py-2 rounded-lg text-sm text-white shadow"
              style={{ backgroundColor: color }}
            >
              + Nuova analisi
            </button>
            {!isArchived && currentAnalysis && (
              <button
                onClick={archiveCurrent}
                className="px-3 py-2 rounded-lg text-sm border-2 hover:bg-gray-50"
                style={{ borderColor: color, color }}
              >
                Archivia
              </button>
            )}
            <button
              onClick={() => setShowHistoryModal(true)}
              className="px-3 py-2 rounded-lg text-sm border-2 border-gray-300 hover:bg-gray-50"
            >
              Storico ({analyses.length})
            </button>
          </div>
        </div>

        {currentAnalysis && (
          <div className="mt-3 pt-3 border-t flex flex-wrap items-center gap-4 text-xs text-gray-500">
            <span>
              Creata: <strong className="text-gray-700">{new Date(currentAnalysis.created_at).toLocaleDateString('it-IT')}</strong>
            </span>
            {currentAnalysis.archived_at && (
              <span>
                Archiviata: <strong className="text-gray-700">{new Date(currentAnalysis.archived_at).toLocaleDateString('it-IT')}</strong>
              </span>
            )}
            <span>
              Step completati: <strong className="text-gray-700">{completedCount}/5</strong>
            </span>
            <span className="ml-auto">
              {saving ? <span className="text-blue-600">Salvataggio...</span> :
               hasUnsavedChanges ? <span className="text-orange-600">Non salvato</span> :
               lastSaved ? <span className="text-green-600">Salvato {lastSaved.toLocaleTimeString('it-IT')}</span> :
               <span className="text-gray-400">Pronto</span>}
            </span>
          </div>
        )}
      </div>

      {isArchived && (
        <div className="bg-gray-100 border-l-4 border-gray-500 rounded-r-lg p-3 flex items-center justify-between">
          <div className="text-sm text-gray-700">
            <strong>Analisi archiviata.</strong> Modalità sola lettura. Per modificare, ripristinala dallo Storico.
          </div>
          <button
            onClick={() => restoreAnalysis(activeAnalysisId).then(() => loadAnalyses())}
            className="px-3 py-1 text-sm border-2 border-gray-500 text-gray-700 rounded hover:bg-white"
          >
            Ripristina
          </button>
        </div>
      )}

      <fieldset disabled={isArchived} className={isArchived ? 'opacity-75 pointer-events-none' : ''}>
        <div className="lpw-card p-6">
          <div className="flex justify-between items-start mb-4">
            <div>
              <h3 className="text-xl font-bold mb-1">5 Step KPI Management</h3>
              <p className="text-sm text-gray-500">
                {currentAnalysis?.label || 'Nessuna analisi'} — Pillar <strong>{pillar.sigla}</strong>
              </p>
            </div>
            <div className="text-right">
              <div className="text-3xl font-bold" style={{ color }}>{completedCount}/5</div>
              <div className="text-xs text-gray-500 uppercase">Step Completati</div>
            </div>
          </div>
          <div className="flex items-center gap-1">
            {KPI_STEPS.map((step, idx) => {
              const isCompleted = stepsData[step.id]?.completato
              const isExpanded = expandedStep === step.id
              return (
                <div key={step.id} className="flex-1 flex items-center">
                  <button
                    onClick={() => setExpandedStep(isExpanded ? null : step.id)}
                    className={`flex flex-col items-center flex-shrink-0 transition-all ${isExpanded ? 'scale-110' : ''}`}
                  >
                    <div
                      className={`w-12 h-12 rounded-full flex items-center justify-center text-xl font-bold shadow ${isCompleted ? 'text-white' : 'bg-white border-2 text-gray-400'}`}
                      style={isCompleted ? { backgroundColor: color } : { borderColor: color }}
                    >
                      {isCompleted ? '✓' : step.num}
                    </div>
                    <div className={`text-xs mt-1 font-medium ${isExpanded ? '' : 'text-gray-500'}`} style={isExpanded ? { color } : {}}>
                      Step {step.num}
                    </div>
                  </button>
                  {idx < KPI_STEPS.length - 1 && (
                    <div className="flex-1 h-1 mx-1 rounded" style={{ backgroundColor: isCompleted ? color : '#e5e7eb' }} />
                  )}
                </div>
              )
            })}
          </div>
        </div>

        {KPI_STEPS.map(step => {
          const data = stepsData[step.id] || { completato: false, note: '' }
          const isExpanded = expandedStep === step.id
          const isCompleted = data?.completato
          return (
            <div
              key={step.id}
              className="lpw-card overflow-hidden transition-all"
              style={{ borderLeft: `4px solid ${isCompleted ? color : '#e5e7eb'}` }}
            >
              <button
                onClick={() => setExpandedStep(isExpanded ? null : step.id)}
                className="w-full px-5 py-4 flex items-center gap-3 hover:bg-gray-50 transition-colors"
                type="button"
              >
                <div
                  className={`w-10 h-10 rounded-lg flex items-center justify-center text-lg font-bold flex-shrink-0 ${isCompleted ? 'text-white' : 'bg-gray-100 text-gray-500'}`}
                  style={isCompleted ? { backgroundColor: color } : {}}
                >
                  {isCompleted ? '✓' : step.num}
                </div>
                <div className="flex-1 text-left">
                  <div className="font-semibold flex items-center gap-2">
                    STEP {step.num} — {step.title}
                    {isCompleted && <span className="px-2 py-0.5 bg-green-100 text-green-700 rounded-full text-xs font-medium">Completato</span>}
                  </div>
                  <div className="text-xs text-gray-500 mt-0.5">{step.desc}</div>
                </div>
                <div className="text-gray-400">{isExpanded ? '▲' : '▼'}</div>
              </button>

              {isExpanded && (
                <div className="px-5 pb-5 pt-2 border-t bg-gray-50">
                  <StepContent
                    step={step}
                    data={data}
                    color={color}
                    onUpdate={(updates) => updateStep(step.id, updates)}
                    allStepsData={stepsData}
                    pillar={pillar}
                  />
                  <div className="mt-4 pt-4 border-t space-y-3">
                    <div>
                      <label className="block text-xs font-medium text-gray-600 uppercase mb-1">Note dello step</label>
                      <textarea
                        value={data.note || ''}
                        onChange={(e) => updateStep(step.id, { note: e.target.value })}
                        rows={3}
                        className="w-full border rounded-lg px-3 py-2 text-sm"
                      />
                    </div>
                    <label className="flex items-center gap-3 p-3 bg-white border-2 rounded-lg cursor-pointer hover:bg-gray-50" style={{ borderColor: isCompleted ? color : '#e5e7eb' }}>
                      <input
                        type="checkbox"
                        checked={isCompleted}
                        onChange={(e) => updateStep(step.id, { completato: e.target.checked })}
                        className="w-5 h-5"
                        style={{ accentColor: color }}
                      />
                      <div className="flex-1">
                        <div className="font-medium text-sm">{isCompleted ? 'Step Completato' : 'Marca come completato'}</div>
                        <div className="text-xs text-gray-500">{isCompleted ? 'Lo step è considerato concluso.' : 'Spunta quando hai finito le attività di questo step.'}</div>
                      </div>
                    </label>
                  </div>
                </div>
              )}
            </div>
          )
        })}
      </fieldset>

      {showNewModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md">
            <div className="px-5 py-3 border-b flex justify-between items-center" style={{ backgroundColor: color, color: 'white' }}>
              <h3 className="font-bold">Nuova Analisi</h3>
              <button onClick={() => setShowNewModal(false)} className="text-white hover:bg-white hover:bg-opacity-20 p-1 rounded">
                <X size={18} />
              </button>
            </div>
            <div className="p-5 space-y-3">
              <div>
                <label className="block text-xs font-bold uppercase text-gray-600 mb-1">
                  Nome analisi
                </label>
                <input
                  type="text"
                  autoFocus
                  value={newLabel}
                  onChange={(e) => setNewLabel(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && createNewAnalysis()}
                  className="w-full border rounded-lg px-3 py-2 text-sm"
                  placeholder="Es: Bindler 11 - Anno 2026"
                />
                <div className="text-xs text-gray-500 mt-1">
                  L'analisi viene creata vuota, da compilare da zero.
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t">
                <button
                  onClick={() => setShowNewModal(false)}
                  className="px-4 py-2 border rounded-lg text-sm"
                >
                  Annulla
                </button>
                <button
                  onClick={createNewAnalysis}
                  className="px-4 py-2 text-white rounded-lg text-sm"
                  style={{ backgroundColor: color }}
                >
                  Crea analisi
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showHistoryModal && (
        <StoricoAnalisiModal
          pillar={pillar}
          color={color}
          analyses={analyses}
          onClose={() => setShowHistoryModal(false)}
          onOpen={openFromHistory}
          onRestore={restoreAnalysis}
          onDelete={deletePermanently}
          onReloadAnalyses={async () => {
            const res = await api.get(`/pillars/${pillar._id}/analyses`)
            setAnalyses(res.data || [])
          }}
        />
      )}
    </div>
  )
}

function StepContent({ step, data, color, onUpdate, allStepsData, pillar }) {
  if (step.id === 'step1_kpi_definition') return <Step1Content data={data} color={color} onUpdate={onUpdate} pillar={pillar} />
  if (step.id === 'step2_pareto_analysis') return <Step2Content data={data} color={color} onUpdate={onUpdate} pillar={pillar} />
  if (step.id === 'step3_target_definition') return <Step3Content data={data} color={color} onUpdate={onUpdate} lossesStep2={allStepsData?.step2_pareto_analysis?.losses || []} pillar={pillar} allStepsData={allStepsData} />
  if (step.id === 'step4_implementation') return <Step4Content data={data} color={color} onUpdate={onUpdate} allStepsData={allStepsData} pillar={pillar} />
  if (step.id === 'step5_close_the_loop') return <Step5Content data={data} color={color} onUpdate={onUpdate} allStepsData={allStepsData} pillar={pillar} />
  return null
}

function Step1Content({ data, color, onUpdate }) {
  const kpiPrincipale = data.kpi_principale || { label: '', baseline: '', target: '', unit: '%', descrizione: '' }

  function updateKpiPrincipale(field, value) {
    const newKpi = { ...kpiPrincipale }
    newKpi[field] = value
    onUpdate({ kpi_principale: newKpi })
  }

  return (
    <div className="space-y-4 mt-3">
      <div className="bg-blue-50 border-l-4 border-blue-400 rounded-r-lg p-3 text-sm text-blue-800">
        <strong>Cosa fare:</strong> Definisci il KPI che vuoi migliorare. Inserisci dove sei oggi e dove vuoi arrivare.
      </div>

      <div className="bg-white p-4 rounded-lg border-2" style={{ borderColor: color }}>
        <h4 className="font-bold text-sm uppercase mb-1" style={{ color }}>KPI Principale</h4>
        <p className="text-xs text-gray-500 mb-3">Esempio: OEE, MTBF, % Scarti, Tempo Setup</p>

        <div className="grid grid-cols-12 gap-2 mb-2">
          <div className="col-span-5">
            <label className="block text-xs font-medium text-gray-600 mb-1">
              Nome KPI <span className="text-red-500">*</span>
            </label>
            <input
              className="w-full border rounded px-3 py-2 text-sm font-bold"
              value={kpiPrincipale.label}
              onChange={(e) => updateKpiPrincipale('label', e.target.value)}
              placeholder="Es: OEE"
            />
          </div>
          <div className="col-span-3">
            <label className="block text-xs font-medium text-gray-600 mb-1">
              Valore attuale (oggi)
            </label>
            <input
              type="number"
              step="0.1"
              className="w-full border rounded px-3 py-2 text-sm"
              value={kpiPrincipale.baseline}
              onChange={(e) => updateKpiPrincipale('baseline', e.target.value)}
              placeholder="Es: 90"
            />
          </div>
          <div className="col-span-3">
            <label className="block text-xs font-medium text-gray-600 mb-1">
              Obiettivo (target)
            </label>
            <input
              type="number"
              step="0.1"
              className="w-full border rounded px-3 py-2 text-sm"
              value={kpiPrincipale.target}
              onChange={(e) => updateKpiPrincipale('target', e.target.value)}
              placeholder="Es: 92"
            />
          </div>
          <div className="col-span-1">
            <label className="block text-xs font-medium text-gray-600 mb-1">Unità</label>
            <input
              className="w-full border rounded px-3 py-2 text-sm"
              value={kpiPrincipale.unit}
              onChange={(e) => updateKpiPrincipale('unit', e.target.value)}
              placeholder="%"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1">Descrizione (opzionale)</label>
          <input
            className="w-full border rounded px-3 py-2 text-sm"
            value={kpiPrincipale.descrizione}
            onChange={(e) => updateKpiPrincipale('descrizione', e.target.value)}
            placeholder="Come misuriamo questo KPI?"
          />
        </div>

        {kpiPrincipale.baseline && kpiPrincipale.target && (
          <div className="mt-3 pt-3 border-t flex items-center gap-3 text-sm">
            <span className="text-gray-500">Da migliorare:</span>
            <span className="font-mono text-lg font-bold" style={{ color }}>
              {kpiPrincipale.baseline} → {kpiPrincipale.target} {kpiPrincipale.unit}
            </span>
            <span className="px-2 py-1 bg-green-100 text-green-700 rounded text-xs font-bold">
              Δ {(parseFloat(kpiPrincipale.target) - parseFloat(kpiPrincipale.baseline)).toFixed(1)} {kpiPrincipale.unit}
            </span>
          </div>
        )}
      </div>
    </div>
  )
}

function Step2Content({ data, color, onUpdate, pillar }) {
  const losses = data.losses || []
  const unit = data.unit || '%'

  const { configs } = useAllConfigurations()
  const clustersConfig = configs.cluster_perdita || []

  function addLoss() {
    onUpdate({
      losses: [...losses, {
        id: Date.now().toString(),
        label: '',
        value: '',
        cluster_id: '',
      }]
    })
  }

  function updateLoss(id, updates) {
    onUpdate({ losses: losses.map(l => l.id === id ? { ...l, ...updates } : l) })
  }

  function removeLoss(id) {
    onUpdate({ losses: losses.filter(l => l.id !== id) })
  }

  function updateUnit(newUnit) { onUpdate({ unit: newUnit }) }

  function getClusterColor(clusterId) {
    const cluster = clustersConfig.find(c => c._id === clusterId)
    return cluster?.color || '#9CA3AF'
  }

  function getClusterLabel(clusterId) {
    const cluster = clustersConfig.find(c => c._id === clusterId)
    return cluster?.label || ''
  }

  const sortedLosses = [...losses].sort((a, b) =>
    (parseFloat(b.value) || 0) - (parseFloat(a.value) || 0)
  )

  const lossesForChart = sortedLosses.map(l => ({
    id: l.id,
    label: l.label || getClusterLabel(l.cluster_id) || 'Senza nome',
    value: parseFloat(l.value) || 0,
    color: getClusterColor(l.cluster_id),
  }))

  return (
    <div className="space-y-3 mt-3">
      <div className="bg-blue-50 border-l-4 border-blue-400 rounded-r-lg p-3 text-sm text-blue-800">
        <strong>Cosa fare:</strong> Elenca le perdite che impattano il KPI. Associa ogni perdita a un <strong>cluster</strong> (es. Colatrice, Temperatrice). Il grafico Pareto si colora automaticamente dal cluster.
      </div>

      {clustersConfig.length === 0 && (
        <div className="bg-yellow-50 border-l-4 border-yellow-400 rounded-r-lg p-3 text-sm text-yellow-800">
          ⚠️ <strong>Nessun cluster configurato.</strong> Vai in <strong>Settings → Cluster di Perdita</strong> per crearli (es. "Colatrice", "Temperatrice", "ORM"). Solo dopo potrai associare le perdite.
        </div>
      )}

      <div className="bg-gray-50 p-3 rounded-lg">
        <label className="block text-xs font-medium text-gray-600 uppercase mb-1">Unità di misura</label>
        <select
          value={unit}
          onChange={(e) => updateUnit(e.target.value)}
          className="w-full md:w-1/2 border rounded-lg px-3 py-1.5 text-sm bg-white"
        >
          {UNITS.map(u => <option key={u.value} value={u.value}>{u.label}</option>)}
        </select>
      </div>

      <div className="flex justify-between items-center">
        <h4 className="font-semibold text-sm uppercase text-gray-700">Top Losses</h4>
        <button
          onClick={addLoss}
          className="text-xs px-3 py-1 text-white rounded shadow"
          style={{ backgroundColor: color }}
        >
          + Aggiungi Loss
        </button>
      </div>

      {sortedLosses.length === 0 ? (
        <div className="bg-white p-6 rounded-lg text-center text-sm text-gray-400 italic">
          Nessuna perdita identificata.
        </div>
      ) : (
        <div className="space-y-2">
          {sortedLosses.map((loss, idx) => {
            const valueNumber = parseFloat(loss.value) || 0
            const clusterColor = getClusterColor(loss.cluster_id)
            return (
              <div key={loss.id} className="bg-white p-3 rounded-lg border">
                <div className="grid grid-cols-12 gap-2 items-center">
                  <div className="col-span-1 text-center font-bold text-gray-400">#{idx + 1}</div>
                  <input
                    className="col-span-4 border rounded px-2 py-1 text-sm font-medium"
                    value={loss.label}
                    onChange={(e) => updateLoss(loss.id, { label: e.target.value })}
                    placeholder="Nome perdita"
                  />
                  <input
                    type="number"
                    step="0.1"
                    className="col-span-2 border rounded px-2 py-1 text-sm"
                    value={loss.value || ''}
                    onChange={(e) => updateLoss(loss.id, { value: e.target.value })}
                    placeholder={`Valore (${unit})`}
                  />
                  <div className="col-span-4 flex items-center gap-2">
                    <div
                      className="w-6 h-6 rounded border-2 flex-shrink-0"
                      style={{ backgroundColor: clusterColor, borderColor: clusterColor }}
                      title={getClusterLabel(loss.cluster_id) || 'Nessun cluster'}
                    />
                    <select
                      className="flex-1 border rounded px-2 py-1 text-sm"
                      value={loss.cluster_id || ''}
                      onChange={(e) => updateLoss(loss.id, { cluster_id: e.target.value })}
                    >
                      <option value="">— Cluster —</option>
                      {clustersConfig.filter(c => c.attivo !== false).map(c => (
                        <option key={c._id} value={c._id}>
                          {c.icon ? `${c.icon} ` : ''}{c.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <button
                    onClick={() => removeLoss(loss.id)}
                    className="col-span-1 text-red-500 hover:bg-red-50 p-1 rounded"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
                {valueNumber > 0 && (
                  <div className="mt-2 bg-gray-200 rounded-full h-2 overflow-hidden">
                    <div
                      className="h-full"
                      style={{
                        width: `${Math.min(100, valueNumber)}%`,
                        backgroundColor: clusterColor,
                      }}
                    />
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      {lossesForChart.length > 0 && (
        <div className="mt-6">
          <ParetoChart
            losses={lossesForChart}
            title={`${pillar?.sigla || 'Pillar'} Losses Deployment`}
            subtitle={pillar?.label || ''}
            targetPercent={80}
            unit={unit}
          />
        </div>
      )}
    </div>
  )
}

function Step3Content({ data, color, onUpdate, lossesStep2 = [], pillar, allStepsData }) {
  const progetti = data.progetti || []

  const step1Data = allStepsData?.step1_kpi_definition || {}
  const kpi1 = step1Data.kpi_principale || {}
  const baselineFromStep1 = kpi1.baseline || ''
  const targetFromStep1 = kpi1.target || ''
  const unitFromStep1 = kpi1.unit || '%'
  const kpiLabel = kpi1.label || 'KPI'

  const { configs } = useAllConfigurations()
  const clustersConfig = configs.cluster_perdita || []

  function getClusterColor(clusterId) {
    const cluster = clustersConfig.find(c => c._id === clusterId)
    return cluster?.color || '#9CA3AF'
  }
  function getClusterLabel(clusterId) {
    const cluster = clustersConfig.find(c => c._id === clusterId)
    return cluster?.label || ''
  }

  const [kaizens, setKaizens] = useState([])
  const [actionPlans, setActionPlans] = useState([])
  useEffect(() => {
    api.get('/kaizens/').then(res => setKaizens(res.data || [])).catch(() => setKaizens([]))
    api.get('/action-plans/').then(res => setActionPlans(res.data || [])).catch(() => setActionPlans([]))
  }, [])

  function addProject() {
    onUpdate({
      progetti: [...progetti, {
        id: Date.now().toString(),
        loss_target_id: '',
        loss_target_label: '',
        type: 'kaizen',
        kaizen_id: '',
        kaizen_numero: '',
        kaizen_titolo: '',
        ap_id: '',
        ap_numero: '',
        ap_titolo: '',
        text_label: '',
        gain_value: '',
        deadline: '',
        status: 'planned',
      }]
    })
  }

  function updateProject(id, updates) {
    onUpdate({ progetti: progetti.map(p => p.id === id ? { ...p, ...updates } : p) })
  }

  function removeProject(id) {
    onUpdate({ progetti: progetti.filter(p => p.id !== id) })
  }

  function handleLossChange(projectId, lossId) {
    const loss = lossesStep2.find(l => l.id === lossId)
    updateProject(projectId, {
      loss_target_id: lossId,
      loss_target_label: loss?.label || '',
    })
  }

  function handleKaizenChange(projectId, kaizenId) {
    const kaizen = kaizens.find(k => k._id === kaizenId)
    updateProject(projectId, {
      kaizen_id: kaizenId,
      kaizen_numero: kaizen?.numero || '',
      kaizen_titolo: kaizen?.titolo || '',
    })
  }

  function handleAPChange(projectId, apId) {
    const ap = actionPlans.find(a => a._id === apId)
    updateProject(projectId, {
      ap_id: apId,
      ap_numero: ap?.numero || '',
      ap_titolo: ap?.titolo || '',
    })
  }

  function changeType(projectId, newType) {
    const updates = { type: newType }
    if (newType !== 'kaizen') { updates.kaizen_id = ''; updates.kaizen_numero = ''; updates.kaizen_titolo = '' }
    if (newType !== 'action_plan') { updates.ap_id = ''; updates.ap_numero = ''; updates.ap_titolo = '' }
    if (newType !== 'text') { updates.text_label = '' }
    updateProject(projectId, updates)
  }

  const baselineNum = parseFloat(baselineFromStep1) || 0
  const totalGain = progetti.reduce((sum, p) => sum + (parseFloat(p.gain_value) || 0), 0)
  const autoForecast = baselineNum + totalGain

  function getProjectLabel(p) {
    if (p.type === 'kaizen') return p.kaizen_numero || p.kaizen_titolo || '(Kaizen non selezionato)'
    if (p.type === 'action_plan') return p.ap_numero || p.ap_titolo || '(AP non selezionato)'
    if (p.type === 'text') return p.text_label || '(senza titolo)'
    return 'Progetto'
  }

  const improvementsForChart = progetti
    .filter(p => parseFloat(p.gain_value))
    .map(p => {
      const loss = lossesStep2.find(l => l.id === p.loss_target_id)
      const clusterColor = getClusterColor(loss?.cluster_id)
      return {
        id: p.id,
        label: getProjectLabel(p),
        value: parseFloat(p.gain_value) || 0,
        color: clusterColor,
      }
    })

  const step1Incomplete = !baselineFromStep1 || !targetFromStep1

  const TYPES = [
    { value: 'kaizen', label: 'Kaizen', icon: '⚡', color: 'bg-blue-100 text-blue-700 border-blue-300' },
    { value: 'action_plan', label: 'Action Plan', icon: '📋', color: 'bg-green-100 text-green-700 border-green-300' },
    { value: 'text', label: 'Testo libero', icon: '📝', color: 'bg-gray-100 text-gray-700 border-gray-300' },
  ]

  return (
    <div className="space-y-3 mt-3">
      <div className="bg-blue-50 border-l-4 border-blue-400 rounded-r-lg p-3 text-sm text-blue-800">
        <strong>Cosa fare:</strong> Per ogni perdita identificata nello <strong>Step 2</strong>, collega un improvement.
        Puoi usare un <strong>Kaizen</strong>, un <strong>Action Plan</strong> o solo un <strong>testo</strong> (per idee veloci).
      </div>

      {step1Incomplete && (
        <div className="bg-yellow-50 border-l-4 border-yellow-400 rounded-r-lg p-3 text-sm text-yellow-800">
          ⚠️ <strong>Compila prima lo Step 1</strong> con Valore attuale e Obiettivo del KPI.
        </div>
      )}

      {lossesStep2.length === 0 && (
        <div className="bg-yellow-50 border-l-4 border-yellow-400 rounded-r-lg p-3 text-sm text-yellow-800">
          ⚠️ <strong>Compila prima lo Step 2</strong> con le perdite.
        </div>
      )}

      <div className="grid grid-cols-3 gap-3">
        <div className="bg-gray-50 border-2 border-gray-300 rounded-lg p-3">
          <label className="block text-xs font-bold uppercase text-gray-600 mb-1">
            Punto di partenza
            <span className="text-[10px] font-normal ml-1 text-gray-500">(da Step 1)</span>
          </label>
          <div className="text-xs text-gray-600 mb-2 truncate">{kpiLabel || 'KPI'}</div>
          <div className="flex items-baseline gap-1">
            <span className="text-2xl font-bold text-gray-700">{baselineFromStep1 || '—'}</span>
            <span className="text-sm text-gray-500">{unitFromStep1}</span>
          </div>
          <div className="text-[10px] text-gray-400 mt-1 italic">Modifica in Step 1</div>
        </div>

        <div className="bg-yellow-50 border-2 border-yellow-400 rounded-lg p-3">
          <label className="block text-xs font-bold uppercase text-yellow-700 mb-1">
            Forecast
            <span className="text-[10px] font-normal ml-1 text-yellow-600">(auto)</span>
          </label>
          <div className="text-xs text-yellow-700 mb-2">Baseline + Σ Gain</div>
          <div className="flex items-baseline gap-1">
            <span className="text-2xl font-bold text-yellow-700">{autoForecast.toFixed(2)}</span>
            <span className="text-sm text-yellow-600">{unitFromStep1}</span>
          </div>
          <div className="text-[10px] text-yellow-700 mt-1">
            = {baselineNum} + {totalGain.toFixed(1)} ({progetti.length} progetti)
          </div>
        </div>

        <div className="bg-orange-50 border-2 border-orange-400 rounded-lg p-3">
          <label className="block text-xs font-bold uppercase text-orange-700 mb-1">
            Obiettivo
            <span className="text-[10px] font-normal ml-1 text-orange-600">(da Step 1)</span>
          </label>
          <div className="text-xs text-orange-700 mb-2 truncate">{kpiLabel || 'KPI'} Target</div>
          <div className="flex items-baseline gap-1">
            <span className="text-2xl font-bold text-orange-700">{targetFromStep1 || '—'}</span>
            <span className="text-sm text-orange-600">{unitFromStep1}</span>
          </div>
          <div className="text-[10px] text-orange-700 mt-1 italic">Modifica in Step 1</div>
        </div>
      </div>

      {targetFromStep1 && autoForecast > 0 && (
        <div className="bg-white p-3 rounded-lg border-2 border-dashed flex items-center justify-center gap-3">
          <span className="text-sm text-gray-600">Forecast vs Target:</span>
          {(() => {
            const targetNum = parseFloat(targetFromStep1) || 0
            const gap = autoForecast - targetNum
            const isPositive = gap >= 0
            return (
              <span className={`text-lg font-bold ${isPositive ? 'text-green-600' : 'text-red-600'}`}>
                {isPositive ? '+' : ''}{gap.toFixed(2)} {unitFromStep1}
                <span className="text-xs ml-2">
                  {isPositive ? '(target raggiungibile)' : '(serve più gain)'}
                </span>
              </span>
            )
          })()}
        </div>
      )}

      <div className="flex justify-between items-center mt-4">
        <h4 className="font-semibold text-sm uppercase text-gray-700">
          Improvements collegati alle perdite ({progetti.length})
        </h4>
        <button
          onClick={addProject}
          className="text-xs px-3 py-1 text-white rounded shadow"
          style={{ backgroundColor: color }}
          disabled={lossesStep2.length === 0}
          title={lossesStep2.length === 0 ? 'Compila prima Step 2' : ''}
        >
          + Aggiungi Improvement
        </button>
      </div>

      {progetti.length === 0 ? (
        <div className="bg-white p-6 rounded-lg text-center text-sm text-gray-400 italic">
          Nessun improvement. Clicca "+ Aggiungi Improvement" per iniziare.
        </div>
      ) : (
        <div className="space-y-2">
          {progetti.map((p, idx) => {
            const loss = lossesStep2.find(l => l.id === p.loss_target_id)
            const clusterColor = getClusterColor(loss?.cluster_id)
            const clusterLabel = getClusterLabel(loss?.cluster_id)
            const type = p.type || 'kaizen'

            return (
              <div
                key={p.id}
                className="bg-white p-3 rounded-lg border-l-4 border"
                style={{ borderLeftColor: clusterColor }}
              >
                <div className="flex items-center gap-2 mb-2">
                  <span className="font-bold text-gray-400 text-sm">#{idx + 1}</span>
                  <div className="flex gap-1">
                    {TYPES.map(t => (
                      <button
                        key={t.value}
                        type="button"
                        onClick={() => changeType(p.id, t.value)}
                        className={`px-2 py-1 rounded text-xs font-medium border-2 transition-all ${
                          type === t.value ? t.color + ' shadow' : 'bg-white border-gray-200 text-gray-500 hover:border-gray-400'
                        }`}
                      >
                        {t.icon} {t.label}
                      </button>
                    ))}
                  </div>
                  <button
                    onClick={() => removeProject(p.id)}
                    className="ml-auto text-red-500 hover:bg-red-50 p-1 rounded"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>

                <div className="grid grid-cols-12 gap-2 items-end">
                  <div className="col-span-3">
                    <label className="block text-[10px] font-medium text-gray-500 uppercase mb-0.5">
                      Loss target (Step 2)
                    </label>
                    <div className="flex items-center gap-1">
                      <div
                        className="w-4 h-4 rounded flex-shrink-0"
                        style={{ backgroundColor: clusterColor }}
                        title={clusterLabel}
                      />
                      <select
                        className="flex-1 border rounded px-2 py-1 text-sm"
                        value={p.loss_target_id || ''}
                        onChange={(e) => handleLossChange(p.id, e.target.value)}
                      >
                        <option value="">— Seleziona —</option>
                        {lossesStep2.map(l => (
                          <option key={l.id} value={l.id}>{l.label || 'Senza nome'}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="col-span-4">
                    <label className="block text-[10px] font-medium text-gray-500 uppercase mb-0.5">
                      {type === 'kaizen' ? 'Kaizen' : type === 'action_plan' ? 'Action Plan' : 'Descrizione'}
                    </label>
                    {type === 'kaizen' && (
                      <>
                        <select
                          className="w-full border rounded px-2 py-1 text-sm"
                          value={p.kaizen_id || ''}
                          onChange={(e) => handleKaizenChange(p.id, e.target.value)}
                        >
                          <option value="">— Seleziona Kaizen —</option>
                          {kaizens.map(k => (
                            <option key={k._id} value={k._id}>
                              {k.numero} — {k.titolo}
                            </option>
                          ))}
                        </select>
                        {p.kaizen_id && (
                          <Link
                            to={`/kaizen/${p.kaizen_id}`}
                            target="_blank"
                            className="text-[10px] text-blue-600 hover:underline mt-0.5 inline-block"
                          >
                            → Apri Kaizen
                          </Link>
                        )}
                      </>
                    )}
                    {type === 'action_plan' && (
                      <>
                        <select
                          className="w-full border rounded px-2 py-1 text-sm"
                          value={p.ap_id || ''}
                          onChange={(e) => handleAPChange(p.id, e.target.value)}
                        >
                          <option value="">— Seleziona AP —</option>
                          {actionPlans.map(a => (
                            <option key={a._id} value={a._id}>
                              {a.numero} — {a.titolo}
                            </option>
                          ))}
                        </select>
                        {p.ap_id && (
                          <Link
                            to={`/action-plan`}
                            target="_blank"
                            className="text-[10px] text-blue-600 hover:underline mt-0.5 inline-block"
                          >
                            → Apri AP
                          </Link>
                        )}
                      </>
                    )}
                    {type === 'text' && (
                      <input
                        type="text"
                        className="w-full border rounded px-2 py-1 text-sm"
                        value={p.text_label || ''}
                        onChange={(e) => updateProject(p.id, { text_label: e.target.value })}
                        placeholder="Es: Sostituire valvola pneumatica"
                      />
                    )}
                  </div>

                  <div className="col-span-2">
                    <label className="block text-[10px] font-medium text-gray-500 uppercase mb-0.5">
                      Gain ({unitFromStep1})
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      className="w-full border rounded px-2 py-1 text-sm font-bold"
                      value={p.gain_value || ''}
                      onChange={(e) => updateProject(p.id, { gain_value: e.target.value })}
                      placeholder={`+/- ${unitFromStep1}`}
                    />
                  </div>

                  <div className="col-span-3">
                    <label className="block text-[10px] font-medium text-gray-500 uppercase mb-0.5">Deadline</label>
                    <input
                      type="date"
                      className="w-full border rounded px-2 py-1 text-sm"
                      value={p.deadline || ''}
                      onChange={(e) => updateProject(p.id, { deadline: e.target.value })}
                    />
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {(baselineNum > 0 || improvementsForChart.length > 0) && (
        <div className="mt-6">
          <div className="bg-white border rounded-lg p-3 mb-2 flex items-center gap-3 text-xs">
            <span className="font-medium text-gray-600">Zoom asse Y:</span>
            <label className="flex items-center gap-1">
              Da:
              <input
                type="number"
                step="0.1"
                value={data.chart_y_min ?? ''}
                onChange={(e) => onUpdate({ chart_y_min: e.target.value === '' ? null : parseFloat(e.target.value) })}
                className="w-20 border rounded px-2 py-1"
                placeholder="auto"
              />
            </label>
            <label className="flex items-center gap-1">
              A:
              <input
                type="number"
                step="0.1"
                value={data.chart_y_max ?? ''}
                onChange={(e) => onUpdate({ chart_y_max: e.target.value === '' ? null : parseFloat(e.target.value) })}
                className="w-20 border rounded px-2 py-1"
                placeholder="auto"
              />
            </label>
            <span className="text-gray-400 italic">(lascia vuoto per scala automatica)</span>
          </div>
          <BridgeChart
            baseline={{ label: kpiLabel || 'Punto di partenza', value: baselineFromStep1 }}
            improvements={improvementsForChart}
            forecast={{ label: 'Forecast', value: autoForecast }}
            target={targetFromStep1 ? { label: `${kpiLabel} Target`, value: targetFromStep1 } : null}
            unit={unitFromStep1}
            title={`${pillar?.sigla || 'Pillar'} Bridge Chart`}
            subtitle={pillar?.label || ''}
            yAxisMin={data.chart_y_min ?? null}
            yAxisMax={data.chart_y_max ?? null}
          />
        </div>
      )}
    </div>
  )
}

function Step4Content({ data, color, onUpdate, allStepsData, pillar }) {
  const step3Progetti = allStepsData?.step3_target_definition?.progetti || []
  const progettiActual = data.progetti_actual || []

  const step1Data = allStepsData?.step1_kpi_definition || {}
  const unitFromStep1 = step1Data.kpi_principale?.unit || '%'

  useEffect(() => {
    const existingStep3Ids = new Set(progettiActual.map(p => p.step3_project_id))
    const newOnes = step3Progetti
      .filter(p => p.status !== 'cancelled' && !existingStep3Ids.has(p.id))
      .map(p => ({
        id: `s4_${p.id}_${Date.now()}`,
        step3_project_id: p.id,
        actual_status: 'not_started',
        actual_gain_value: '',
        actual_completion_date: '',
        notes: '',
      }))
    if (newOnes.length > 0) {
      onUpdate({ progetti_actual: [...progettiActual, ...newOnes] })
    }
  }, [step3Progetti.length])

  useEffect(() => {
    const step3Ids = new Set(step3Progetti.map(p => p.id))
    const cleaned = progettiActual.filter(p => step3Ids.has(p.step3_project_id))
    if (cleaned.length !== progettiActual.length) {
      onUpdate({ progetti_actual: cleaned })
    }
  }, [step3Progetti.length])

  function updateActual(id, updates) {
    onUpdate({ progetti_actual: progettiActual.map(p => p.id === id ? { ...p, ...updates } : p) })
  }

  function getPlannedData(actualProject) {
    return step3Progetti.find(s => s.id === actualProject.step3_project_id) || null
  }

  function getProjectLabel(planned) {
    if (!planned) return '(progetto rimosso)'
    if (planned.type === 'kaizen') return planned.kaizen_numero || planned.kaizen_titolo || '(Kaizen non selezionato)'
    if (planned.type === 'action_plan') return planned.ap_numero || planned.ap_titolo || '(AP non selezionato)'
    if (planned.type === 'text') return planned.text_label || '(senza titolo)'
    return 'Progetto'
  }

  function getTypeIcon(planned) {
    if (!planned) return '❓'
    if (planned.type === 'kaizen') return '⚡'
    if (planned.type === 'action_plan') return '📋'
    if (planned.type === 'text') return '📝'
    return '•'
  }

  const ACTUAL_STATUS = [
    { value: 'not_started', label: 'Da iniziare', color: 'bg-gray-100 text-gray-700 border-gray-300' },
    { value: 'in_progress', label: 'In Corso', color: 'bg-yellow-100 text-yellow-700 border-yellow-400' },
    { value: 'done', label: 'Completato', color: 'bg-green-100 text-green-700 border-green-400' },
    { value: 'blocked', label: 'Bloccato', color: 'bg-orange-100 text-orange-700 border-orange-300' },
    { value: 'cancelled', label: 'Annullato', color: 'bg-red-100 text-red-700 border-red-300' },
  ]

  const summary = {
    totale: progettiActual.length,
    da_iniziare: progettiActual.filter(p => (p.actual_status || 'not_started') === 'not_started').length,
    in_corso: progettiActual.filter(p => p.actual_status === 'in_progress').length,
    completati: progettiActual.filter(p => p.actual_status === 'done').length,
    bloccati: progettiActual.filter(p => p.actual_status === 'blocked').length,
    annullati: progettiActual.filter(p => p.actual_status === 'cancelled').length,
  }

  const totalGainPlanned = progettiActual.reduce((sum, p) => {
    const planned = getPlannedData(p)
    return sum + (parseFloat(planned?.gain_value) || 0)
  }, 0)
  const totalGainActual = progettiActual.reduce((sum, p) =>
    sum + (parseFloat(p.actual_gain_value) || 0), 0)
  const gainGap = totalGainActual - totalGainPlanned

  return (
    <div className="space-y-3 mt-3">
      <div className="bg-blue-50 border-l-4 border-blue-400 rounded-r-lg p-3 text-sm text-blue-800">
        <strong>Cosa fare:</strong> Monitora l'avanzamento reale dei progetti pianificati nello Step 3.
        Indica lo <strong>stato</strong> e il <strong>Gain effettivo</strong> ({unitFromStep1}) per ognuno.
      </div>

      {step3Progetti.length === 0 && (
        <div className="bg-yellow-50 border-l-4 border-yellow-400 rounded-r-lg p-3 text-sm text-yellow-800">
          ⚠️ <strong>Compila prima lo Step 3</strong> con i progetti da realizzare.
        </div>
      )}

      {progettiActual.length > 0 && (
        <div className="bg-white rounded-lg border-2 p-4" style={{ borderColor: color }}>
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mb-3">
            <SummaryBlock label="Da iniziare" value={summary.da_iniziare} color="gray" />
            <SummaryBlock label="In corso" value={summary.in_corso} color="yellow" />
            <SummaryBlock label="Completati" value={summary.completati} color="green" />
            <SummaryBlock label="Bloccati" value={summary.bloccati} color="orange" />
            <SummaryBlock label="Annullati" value={summary.annullati} color="red" />
          </div>

          <div className="grid grid-cols-3 gap-3 pt-3 border-t">
            <div className="text-center">
              <div className="text-xs text-gray-500 uppercase">Gain Pianificato</div>
              <div className="text-xl font-bold text-gray-700">
                +{totalGainPlanned.toFixed(2)} <span className="text-sm">{unitFromStep1}</span>
              </div>
            </div>
            <div className="text-center">
              <div className="text-xs text-gray-500 uppercase">Gain Reale</div>
              <div className="text-xl font-bold" style={{ color }}>
                +{totalGainActual.toFixed(2)} <span className="text-sm">{unitFromStep1}</span>
              </div>
            </div>
            <div className="text-center">
              <div className="text-xs text-gray-500 uppercase">Δ Gap</div>
              <div className={`text-xl font-bold ${gainGap >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                {gainGap >= 0 ? '+' : ''}{gainGap.toFixed(2)} <span className="text-sm">{unitFromStep1}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      <h4 className="font-semibold text-sm uppercase text-gray-700 mt-4">
        Tracking ({progettiActual.length})
      </h4>

      {progettiActual.length === 0 ? (
        <div className="bg-white p-6 rounded-lg text-center text-sm text-gray-400 italic">
          Nessun progetto da monitorare. Aggiungi progetti nello Step 3.
        </div>
      ) : (
        <div className="space-y-2">
          {progettiActual.map((p, idx) => {
            const planned = getPlannedData(p)
            const projectLabel = getProjectLabel(planned)
            const typeIcon = getTypeIcon(planned)
            const status = p.actual_status || 'not_started'
            const statusInfo = ACTUAL_STATUS.find(s => s.value === status) || ACTUAL_STATUS[0]
            const gainPlanned = parseFloat(planned?.gain_value) || 0
            const gainActual = parseFloat(p.actual_gain_value) || 0
            const gap = gainActual - gainPlanned
            const isOrphan = !planned

            return (
              <div
                key={p.id}
                className={`bg-white p-3 rounded-lg border-l-4 border ${isOrphan ? 'opacity-50' : ''}`}
                style={{ borderLeftColor: isOrphan ? '#ef4444' : color }}
              >
                <div className="flex items-center gap-2 mb-2">
                  <span className="font-bold text-gray-400 text-sm">#{idx + 1}</span>
                  <span className="text-xl">{typeIcon}</span>
                  <div className="flex-1 px-2 py-1 text-sm font-medium text-gray-700">
                    {projectLabel}
                    {planned?.loss_target_label && (
                      <span className="ml-2 text-xs text-gray-500 font-normal">
                        → {planned.loss_target_label}
                      </span>
                    )}
                  </div>
                  {isOrphan && (
                    <span className="px-2 py-1 bg-red-100 text-red-700 rounded text-xs font-bold">
                      Step 3 rimosso
                    </span>
                  )}
                  <span className={`px-2 py-1 rounded text-xs font-bold border ${statusInfo.color}`}>
                    {statusInfo.label}
                  </span>
                </div>

                <div className="grid grid-cols-12 gap-2">
                  <div className="col-span-3">
                    <label className="block text-[10px] font-medium text-gray-500 uppercase mb-0.5">
                      Stato
                    </label>
                    <select
                      className="w-full border rounded px-2 py-1 text-xs"
                      value={status}
                      onChange={(e) => updateActual(p.id, { actual_status: e.target.value })}
                    >
                      {ACTUAL_STATUS.map(s => (
                        <option key={s.value} value={s.value}>{s.label}</option>
                      ))}
                    </select>
                  </div>

                  <div className="col-span-2">
                    <label className="block text-[10px] font-medium text-gray-500 uppercase mb-0.5">
                      Pianificato
                    </label>
                    <div className="w-full border rounded px-2 py-1 text-xs font-mono bg-gray-50 text-gray-700">
                      +{gainPlanned.toFixed(1)} {unitFromStep1}
                    </div>
                  </div>

                  <div className="col-span-2">
                    <label className="block text-[10px] font-medium text-gray-500 uppercase mb-0.5">
                      Reale ({unitFromStep1})
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      className="w-full border rounded px-2 py-1 text-xs font-bold"
                      value={p.actual_gain_value || ''}
                      onChange={(e) => updateActual(p.id, { actual_gain_value: e.target.value })}
                      placeholder={`es +${gainPlanned}`}
                    />
                  </div>

                  <div className="col-span-2">
                    <label className="block text-[10px] font-medium text-gray-500 uppercase mb-0.5">
                      Δ Gap
                    </label>
                    <div
                      className={`w-full border rounded px-2 py-1 text-xs font-bold text-center ${
                        gap >= 0
                          ? 'bg-green-50 border-green-300 text-green-700'
                          : 'bg-red-50 border-red-300 text-red-700'
                      }`}
                    >
                      {gap >= 0 ? '+' : ''}{gap.toFixed(1)} {unitFromStep1}
                    </div>
                  </div>

                  <div className="col-span-3">
                    <label className="block text-[10px] font-medium text-gray-500 uppercase mb-0.5">
                      Data fine
                    </label>
                    <input
                      type="date"
                      className="w-full border rounded px-2 py-1 text-xs"
                      value={p.actual_completion_date || ''}
                      onChange={(e) => updateActual(p.id, { actual_completion_date: e.target.value })}
                    />
                  </div>
                </div>

                <div className="mt-2">
                  <input
                    type="text"
                    className="w-full border rounded px-2 py-1 text-xs"
                    value={p.notes || ''}
                    onChange={(e) => updateActual(p.id, { notes: e.target.value })}
                    placeholder="Note brevi (opzionale)"
                  />
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

function SummaryBlock({ label, value, color = 'gray' }) {
  const colors = { gray: 'text-gray-700 bg-gray-50', indigo: 'text-indigo-700 bg-indigo-50', purple: 'text-purple-700 bg-purple-50', yellow: 'text-yellow-700 bg-yellow-50', green: 'text-green-700 bg-green-50', orange: 'text-orange-700 bg-orange-50' }
  return (
    <div className={`text-center rounded-lg py-2 ${colors[color]}`}>
      <div className="text-2xl font-bold">{value}</div>
      <div className="text-[10px] uppercase font-medium">{label}</div>
    </div>
  )
}

function Step5Content({ data, color, onUpdate, allStepsData, pillar }) {
  const step1Data = allStepsData?.step1_kpi_definition || {}
  const step3Data = allStepsData?.step3_target_definition || {}
  const step4Data = allStepsData?.step4_implementation || {}

  const kpi1 = step1Data.kpi_principale || {}
  const baselineFromStep1 = kpi1.baseline || ''
  const targetFromStep1 = kpi1.target || ''
  const unitFromStep1 = kpi1.unit || '%'
  const kpiLabel = kpi1.label || 'KPI'

  const { configs } = useAllConfigurations()
  const clustersConfig = configs.cluster_perdita || []
  function getClusterColor(clusterId) {
    const cluster = clustersConfig.find(c => c._id === clusterId)
    return cluster?.color || '#9CA3AF'
  }

  const lossesStep2 = allStepsData?.step2_pareto_analysis?.losses || []

  const progettiStep3 = step3Data.progetti || []
  const improvementsPlanned = progettiStep3
    .filter(p => parseFloat(p.gain_value))
    .map(p => {
      const loss = lossesStep2.find(l => l.id === p.loss_target_id)
      const clusterColor = getClusterColor(loss?.cluster_id)
      const label =
        p.type === 'kaizen' ? (p.kaizen_numero || 'Kaizen') :
        p.type === 'action_plan' ? (p.ap_numero || 'AP') :
        (p.text_label || 'Idea')
      return {
        id: p.id,
        label,
        value: parseFloat(p.gain_value) || 0,
        color: clusterColor,
      }
    })

  const progettiStep4 = step4Data.progetti_actual || []
  const improvementsActual = progettiStep4
    .filter(p => parseFloat(p.actual_gain_value))
    .map(p => {
      const step3p = progettiStep3.find(s => s.id === p.step3_project_id)
      const loss = lossesStep2.find(l => l.id === step3p?.loss_target_id)
      const clusterColor = getClusterColor(loss?.cluster_id)
      const label =
        step3p?.type === 'kaizen' ? (step3p?.kaizen_numero || 'Kaizen') :
        step3p?.type === 'action_plan' ? (step3p?.ap_numero || 'AP') :
        (step3p?.text_label || 'Idea')
      return {
        id: p.id,
        label,
        value: parseFloat(p.actual_gain_value) || 0,
        color: clusterColor,
      }
    })

  const baselineNum = parseFloat(baselineFromStep1) || 0
  const targetNum = parseFloat(targetFromStep1) || 0
  const totalGainPlanned = improvementsPlanned.reduce((s, i) => s + i.value, 0)
  const forecastPlannedValue = baselineNum + totalGainPlanned

  const totalGainActual = improvementsActual.reduce((sum, i) => sum + i.value, 0)
  const actualValue = baselineNum + totalGainActual

  const gapActualVsPlanned = actualValue - forecastPlannedValue
  const gapActualVsTarget = actualValue - targetNum

  let perfStatus = { label: 'In corso', color: 'bg-gray-100 text-gray-700', emoji: '⏳' }
  if (totalGainActual > 0) {
    if (gapActualVsTarget >= 0) {
      perfStatus = { label: 'Target superato', color: 'bg-green-500 text-white', emoji: '🏆' }
    } else if (Math.abs(gapActualVsTarget) / targetNum < 0.05) {
      perfStatus = { label: 'Target quasi raggiunto', color: 'bg-yellow-500 text-white', emoji: '⚠️' }
    } else {
      perfStatus = { label: 'Sotto target', color: 'bg-red-500 text-white', emoji: '❌' }
    }
  }

  const step1Incomplete = !baselineFromStep1 || !targetFromStep1
  const step3Empty = improvementsPlanned.length === 0
  const step4Empty = totalGainActual === 0

  return (
    <div className="space-y-3 mt-3">
      <div className="bg-blue-50 border-l-4 border-blue-400 rounded-r-lg p-3 text-sm text-blue-800">
        <strong>Cosa fare:</strong> Confronto finale tra pianificato (Step 3) e reale (Step 4).
        Il sistema calcola tutto automaticamente.
      </div>

      {step1Incomplete && (
        <div className="bg-yellow-50 border-l-4 border-yellow-400 rounded-r-lg p-3 text-sm text-yellow-800">
          ⚠️ Compila prima <strong>Step 1</strong> (KPI).
        </div>
      )}
      {step3Empty && (
        <div className="bg-yellow-50 border-l-4 border-yellow-400 rounded-r-lg p-3 text-sm text-yellow-800">
          ⚠️ Compila <strong>Step 3</strong> con i progetti pianificati.
        </div>
      )}
      {step4Empty && !step3Empty && (
        <div className="bg-yellow-50 border-l-4 border-yellow-400 rounded-r-lg p-3 text-sm text-yellow-800">
          ⚠️ <strong>Step 4</strong>: marca almeno un progetto come "Completato" con Gain Reale.
        </div>
      )}

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="bg-gray-50 border-2 border-gray-300 rounded-lg p-3 text-center">
          <div className="text-[10px] uppercase font-bold text-gray-500 mb-1">Punto di partenza</div>
          <div className="text-2xl font-bold text-gray-700">{baselineNum.toFixed(2)}</div>
          <div className="text-xs text-gray-500">{unitFromStep1}</div>
        </div>
        <div className="bg-yellow-50 border-2 border-yellow-400 rounded-lg p-3 text-center">
          <div className="text-[10px] uppercase font-bold text-yellow-700 mb-1">Pianificato</div>
          <div className="text-2xl font-bold text-yellow-700">{forecastPlannedValue.toFixed(2)}</div>
          <div className="text-xs text-yellow-600">{unitFromStep1}</div>
        </div>
        <div className="bg-orange-50 border-2 border-orange-400 rounded-lg p-3 text-center ring-2 ring-orange-300 shadow-md">
          <div className="text-[10px] uppercase font-bold text-orange-700 mb-1">Reale (Actual)</div>
          <div className="text-2xl font-bold text-orange-700">{actualValue.toFixed(2)}</div>
          <div className="text-xs text-orange-600">{unitFromStep1}</div>
        </div>
        <div className="bg-emerald-50 border-2 border-emerald-400 rounded-lg p-3 text-center">
          <div className="text-[10px] uppercase font-bold text-emerald-700 mb-1">Target</div>
          <div className="text-2xl font-bold text-emerald-700">{targetNum.toFixed(2)}</div>
          <div className="text-xs text-emerald-600">{unitFromStep1}</div>
        </div>
      </div>

      <div className="bg-white p-4 rounded-lg border-2 border-dashed">
        <div className="flex flex-wrap items-center justify-center gap-6">
          <div className={`px-4 py-2 rounded-lg text-sm font-bold ${perfStatus.color} shadow-sm`}>
            {perfStatus.emoji} {perfStatus.label}
          </div>
          <div className="flex items-center gap-2 text-sm">
            <span className="text-gray-600">Δ Reale vs Pianificato:</span>
            <span className={`font-bold ${gapActualVsPlanned >= 0 ? 'text-green-600' : 'text-red-600'}`}>
              {gapActualVsPlanned >= 0 ? '+' : ''}{gapActualVsPlanned.toFixed(2)} {unitFromStep1}
            </span>
          </div>
          <div className="flex items-center gap-2 text-sm">
            <span className="text-gray-600">Δ Reale vs Target:</span>
            <span className={`font-bold ${gapActualVsTarget >= 0 ? 'text-green-600' : 'text-red-600'}`}>
              {gapActualVsTarget >= 0 ? '+' : ''}{gapActualVsTarget.toFixed(2)} {unitFromStep1}
            </span>
          </div>
        </div>
      </div>

      {baselineNum > 0 && (
        <div className="mt-4">
          <div className="bg-white border rounded-lg p-3 mb-2 flex items-center justify-center gap-3 text-xs">
            <span className="font-medium text-gray-600">Zoom asse Y:</span>
            <label className="flex items-center gap-1">
              Da:
              <input
                type="number"
                step="0.1"
                value={data.chart_y_min ?? ''}
                onChange={(e) => onUpdate({ chart_y_min: e.target.value === '' ? null : parseFloat(e.target.value) })}
                className="w-20 border rounded px-2 py-1"
                placeholder="auto"
              />
            </label>
            <label className="flex items-center gap-1">
              A:
              <input
                type="number"
                step="0.1"
                value={data.chart_y_max ?? ''}
                onChange={(e) => onUpdate({ chart_y_max: e.target.value === '' ? null : parseFloat(e.target.value) })}
                className="w-20 border rounded px-2 py-1"
                placeholder="auto"
              />
            </label>
            <span className="text-gray-400 italic">(lascia vuoto per scala automatica)</span>
          </div>
          <div className="w-full">
            <BridgeChart
              baseline={{ label: kpiLabel || 'Punto di partenza', value: baselineNum }}
              improvements={improvementsPlanned}
              improvementsActual={improvementsActual}
              forecast={{ label: 'Pianificato (Forecast)', value: forecastPlannedValue }}
              actual={totalGainActual !== 0 ? { label: 'Reale (Actual)', value: actualValue } : null}
              target={targetNum > 0 ? { label: `Target (${kpiLabel})`, value: targetNum } : null}
              unit={unitFromStep1}
              title={`${pillar?.sigla || 'Pillar'} Close the Loop`}
              subtitle={pillar?.label || ''}
              yAxisMin={data.chart_y_min ?? null}
              yAxisMax={data.chart_y_max ?? null}
            />
          </div>
        </div>
      )}
    </div>
  )
}

function BridgeCell({ label, value, autoValue, isOverridden, onChange, onReset, colSpan = 'col-span-3', suffix = '' }) {
  return (
    <div className={colSpan}>
      <div className="flex items-center justify-between mb-0.5">
        <label className="block text-[10px] font-medium text-gray-500 uppercase">{label}</label>
        {isOverridden && <button onClick={onReset} className="text-[10px] text-blue-600 hover:underline" title="Ripristina automatico">↺ auto</button>}
      </div>
      <div className="relative">
        <input type="number" className={`w-full border rounded px-2 py-1 text-xs ${isOverridden ? 'bg-yellow-50 border-yellow-400 font-bold' : 'bg-gray-50'}`} value={value} onChange={(e) => onChange(e.target.value)} placeholder={autoValue ? String(autoValue) : '0'} />
        {suffix && <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-gray-400 pointer-events-none">{suffix}</span>}
      </div>
      {!isOverridden && autoValue !== '' && autoValue !== 0 && <div className="text-[9px] text-gray-400 mt-0.5">auto: {Number(autoValue).toLocaleString('it-IT')}</div>}
    </div>
  )
}

const KZ_WIDTHS_KEY = 'lpw_kaizen_column_widths_v3'
const KZ_SORT_KEY = 'lpw_kaizen_sort_v1'
const KZ_MAX_WIDTH = 1000
const KZ_COLUMNS = [
  { key: 'numero', label: '#', title: 'Numero', width: 110, min: 80 },
  { key: 'titolo', label: 'Titolo', width: 340, min: 120 },
  { key: 'stato', label: 'Stato', width: 110, min: 80 },
  { key: 'reparto', label: 'Reparto', width: 170, min: 80 },
  { key: 'linea', label: 'Linea', width: 130, min: 70 },
  { key: 'aperto', label: 'Aperto da', width: 110, min: 80 },
  { key: 'creatore', label: 'Creatore', width: 96, min: 70 },
]
const KZ_DEFAULT_WIDTHS = Object.fromEntries(KZ_COLUMNS.map(column => [column.key, column.width]))
const KZ_STATO_ORDER = ['Aperto', 'In Corso', 'Chiuso', 'Cancelled']
const kzCollator = new Intl.Collator('it', { numeric: true, sensitivity: 'base' })

function kzClamp(column, value) {
  return Math.min(Math.max(Math.round(value), column.min), KZ_MAX_WIDTH)
}

function kzReadWidths() {
  try {
    const stored = JSON.parse(window.localStorage.getItem(KZ_WIDTHS_KEY) || 'null')
    if (!stored || typeof stored !== 'object') return { ...KZ_DEFAULT_WIDTHS }
    const widths = {}
    KZ_COLUMNS.forEach(column => {
      const value = Number(stored[column.key])
      widths[column.key] = Number.isFinite(value) ? kzClamp(column, value) : column.width
    })
    return widths
  } catch {
    return { ...KZ_DEFAULT_WIDTHS }
  }
}

function kzWriteWidths(widths) {
  try {
    window.localStorage.setItem(KZ_WIDTHS_KEY, JSON.stringify(widths))
  } catch {
    return
  }
}

function kzReadSort() {
  try {
    const saved = JSON.parse(window.localStorage.getItem(KZ_SORT_KEY) || 'null')
    if (saved && KZ_COLUMNS.some(column => column.key === saved.key) && (saved.dir === 'asc' || saved.dir === 'desc')) return saved
    return null
  } catch {
    return null
  }
}

function kzWriteSort(sort) {
  try {
    if (sort) window.localStorage.setItem(KZ_SORT_KEY, JSON.stringify(sort))
    else window.localStorage.removeItem(KZ_SORT_KEY)
  } catch {
    return
  }
}

function kzGiorni(kaizen) {
  const value = kaizen.data_apertura || kaizen.created_at
  if (!value) return null
  const time = new Date(value).getTime()
  if (!Number.isFinite(time)) return null
  return Math.floor((Date.now() - time) / 86400000)
}

function kzSortValue(kaizen, key) {
  if (key === 'numero') return kaizen.numero || ''
  if (key === 'titolo') return kaizen.titolo || ''
  if (key === 'stato') {
    if (!kaizen.stato) return null
    const index = KZ_STATO_ORDER.indexOf(kaizen.stato)
    return index >= 0 ? index : KZ_STATO_ORDER.length
  }
  if (key === 'reparto') return kaizen.reparto || ''
  if (key === 'linea') return kaizen.linea || ''
  if (key === 'aperto') return kzGiorni(kaizen)
  if (key === 'creatore') return kaizen.creatore_nome || ''
  return ''
}

function kzSort(items, sort) {
  if (!sort) return items
  const factor = sort.dir === 'desc' ? -1 : 1
  return [...items].sort((a, b) => {
    const va = kzSortValue(a, sort.key)
    const vb = kzSortValue(b, sort.key)
    const emptyA = va === null || va === ''
    const emptyB = vb === null || vb === ''
    if (emptyA && emptyB) return 0
    if (emptyA) return 1
    if (emptyB) return -1
    if (typeof va === 'number' && typeof vb === 'number') {
      if (va !== vb) return factor * (va - vb)
      if (sort.key === 'stato') return factor * kzCollator.compare(a.stato || '', b.stato || '')
      return 0
    }
    return factor * kzCollator.compare(String(va), String(vb))
  })
}

function KzGiorniBadge({ giorni, stato }) {
  if (giorni === null) return <span className="text-gray-400">—</span>
  if (stato === 'Chiuso') return <span className="lpw-badge">Chiuso</span>
  let colorClass = 'lpw-badge-ok'
  if (giorni > 30) colorClass = 'lpw-badge-danger'
  else if (giorni > 7) colorClass = 'lpw-badge-warn'
  const label = giorni === 0 ? 'oggi' : `${giorni} giorni`
  return <span className={`lpw-badge ${colorClass}`}>{label}</span>
}

function KzResizeHandle({ label, width, min, onResize, onCommit, onReset }) {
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
      aria-valuemax={KZ_MAX_WIDTH}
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

function KzSortButton({ column, sort, onToggle }) {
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

function KaizenList({ kaizens, pillar }) {
  const [widths, setWidths] = useState(kzReadWidths)
  const widthsRef = useRef(widths)
  const [sort, setSort] = useState(kzReadSort)
  const wrapRef = useRef(null)
  const [wrapWidth, setWrapWidth] = useState(0)

  useEffect(() => { kzWriteSort(sort) }, [sort])

  useEffect(() => {
    const wrap = wrapRef.current
    if (!wrap) return undefined
    const measure = () => setWrapWidth(wrap.clientWidth)
    measure()
    if (typeof ResizeObserver !== 'function') {
      window.addEventListener('resize', measure)
      return () => window.removeEventListener('resize', measure)
    }
    const observer = new ResizeObserver(measure)
    observer.observe(wrap)
    return () => observer.disconnect()
  }, [kaizens.length])

  function toggleSort(key) {
    setSort(prev => {
      if (!prev || prev.key !== key) return { key, dir: 'asc' }
      if (prev.dir === 'asc') return { key, dir: 'desc' }
      return null
    })
  }

  function resize(key, value, persist) {
    const column = KZ_COLUMNS.find(item => item.key === key)
    const next = { ...widthsRef.current, [key]: kzClamp(column, value) }
    widthsRef.current = next
    setWidths(next)
    if (persist) kzWriteWidths(next)
  }

  function commit() {
    kzWriteWidths(widthsRef.current)
  }

  if (kaizens.length === 0) {
    return (
      <div className="lpw-card p-12 text-center">
        <h3 className="font-semibold mb-1">Nessun Kaizen collegato</h3>
        <p className="text-sm text-gray-500 mb-3">Crea un Kaizen e collegalo al Pillar <strong>{pillar.sigla}</strong></p>
        <Link to="/kaizen" className="text-primary hover:underline text-sm">Vai a Kaizen</Link>
      </div>
    )
  }

  const othersWidth = KZ_COLUMNS.filter(column => column.key !== 'titolo').reduce((sum, column) => sum + widths[column.key], 0)
  const titoloWidth = Math.max(widths.titolo, wrapWidth - othersWidth)
  const shown = { ...widths, titolo: titoloWidth }
  const tableWidth = othersWidth + titoloWidth
  const sorted = kzSort(kaizens, sort)

  return (
    <div className="lpw-card overflow-hidden">
      <div className="px-4 pt-4 pb-3">
        <h3 className="lpw-section-title">Kaizen collegati al Pillar {pillar.sigla}</h3>
      </div>
      <div ref={wrapRef} className="overflow-x-auto">
        <table className="text-sm" style={{ tableLayout: 'fixed', width: tableWidth }}>
          <colgroup>
            {KZ_COLUMNS.map(column => <col key={column.key} style={{ width: shown[column.key] }} />)}
          </colgroup>
          <thead className="bg-background/70">
            <tr className="text-left text-gray-500 border-y border-warm-border">
              {KZ_COLUMNS.map(column => (
                <th
                  key={column.key}
                  aria-sort={sort?.key === column.key ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
                  className="relative px-3 py-4 overflow-visible"
                >
                  <KzSortButton column={column} sort={sort} onToggle={toggleSort} />
                  <KzResizeHandle
                    label={column.title || column.label}
                    width={shown[column.key]}
                    min={column.min}
                    onResize={(value, persist) => resize(column.key, value, persist)}
                    onCommit={commit}
                    onReset={() => resize(column.key, column.width, true)}
                  />
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {sorted.map(k => (
              <tr key={k._id} className="border-t border-warm-border hover:bg-background/60">
                <td className="px-3 py-4 overflow-hidden">
                  <Link to={`/kaizen/${k._id}`} title={k.numero} className="block truncate text-primary font-mono hover:underline">
                    {k.numero}
                  </Link>
                </td>
                <td className="px-3 py-4 font-medium overflow-hidden">
                  <Link to={`/kaizen/${k._id}`} title={k.titolo} className="break-words hover:text-primary" style={{ display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{k.titolo}</Link>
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
                  <KzGiorniBadge giorni={kzGiorni(k)} stato={k.stato} />
                </td>
                <td className="px-3 py-4"><UserInitials name={k.creatore_nome} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function MaturityPlaceholder({ color }) {
  return (
    <div className="lpw-card p-8 text-center">
      <h2 className="text-2xl font-bold mb-1">Maturity Grid</h2>
      <p className="text-sm text-gray-500 mb-4">Audit JIPM World-Class Manufacturing</p>
      <div className="bg-gradient-to-r from-blue-50 to-purple-50 border-l-4 border-blue-400 p-4 rounded-r-lg max-w-lg mx-auto">
        <div className="font-bold text-blue-900 mb-1">In sviluppo futuro</div>
      </div>
    </div>
  )
}

function getDefaultMasterplan() {
  const currentYear = new Date().getFullYear()
  const startYear = currentYear - 1
  return {
    steps: [
      { id: 's1', num: 1, label: 'Define Target & Vision on Volume & Productivity' },
      { id: 's2', num: 2, label: 'Deploy and Attack Machine Productivity losses' },
      { id: 's3', num: 3, label: 'Deploy and Attack Labour Organizational losses' },
      { id: 's4', num: 4, label: 'Improve Resource Saturation at Macro Level' },
      { id: 's5', num: 5, label: 'Improve Resource Saturation at Micro Level' },
      { id: 's6', num: 6, label: 'Develop the daily control system to hold the gains' },
    ].map(step => ({ ...step, planned: { start: null, end: null }, completed: { start: null, end: null } })),
    cells: {},
    start_year: startYear,
    end_year: startYear + 6,
    start_date: `${startYear}-01-01`,
    duration_count: 28,
    granularity: 'quarter',
  }
}

function normalizeMasterplan(saved) {
  if (!saved) return getDefaultMasterplan()
  if (saved.granularity) {
    const startYear = saved.start_year || Number(String(saved.start_date || '').slice(0, 4)) || new Date().getFullYear() - 1
    return {
      ...saved,
      granularity: 'quarter',
      start_date: saved.granularity === 'quarter' && saved.start_date ? saved.start_date : `${startYear}-01-01`,
      start_year: startYear,
      duration_count: saved.granularity === 'quarter' && saved.duration_count ? saved.duration_count : 28,
    }
  }
  const startYear = saved.start_year || new Date().getFullYear() - 1
  const endYear = Math.max(saved.end_year || startYear, startYear)
  const quarterStart = (year, quarter) => `${year}-${String((quarter - 1) * 3 + 1).padStart(2, '0')}-01`
  const steps = (saved.steps || []).map(step => {
    const planned = []
    const completed = []
    for (let year = startYear; year <= endYear; year++) {
      for (let quarter = 1; quarter <= 4; quarter++) {
        const value = saved.cells?.[`${step.id}_${year}_${quarter}`] || 0
        if (value >= 1) planned.push(quarterStart(year, quarter))
        if (value === 2) completed.push(quarterStart(year, quarter))
      }
    }
    return {
      id: step.id,
      num: step.num,
      label: step.label,
      planned: { start: planned[0] || null, end: planned[planned.length - 1] || null },
      completed: { start: completed[0] || null, end: completed[completed.length - 1] || null },
    }
  })
  return {
    steps,
    cells: {},
    start_year: startYear,
    end_year: endYear,
    start_date: `${startYear}-01-01`,
    duration_count: (endYear - startYear + 1) * 4,
    granularity: 'quarter',
  }
}

function MasterPlanTab({ pillar }) {
  const savedRaw = pillar.gantt_items?.find(i => i?.type === 'masterplan')?.data
  const [initial] = useState(() => normalizeMasterplan(savedRaw))
  const itemsRef = useRef(pillar.gantt_items || [])
  itemsRef.current = pillar.gantt_items || []

  async function handleChange(data) {
    const next = [...itemsRef.current.filter(item => item?.type !== 'masterplan'), { type: 'masterplan', data }]
    await api.put(`/pillars/${pillar._id}`, { gantt_items: next })
    return true
  }

  return (
    <div className="lpw-card p-4 sm:p-6 min-w-0 overflow-hidden">
      <KaizenGantMasterPlan
        key={pillar._id}
        title="Masterplan del pilastro"
        stepsLabel="Step del pilastro"
        quartersOnly
        value={initial}
        onChange={handleChange}
      />
    </div>
  )
}
