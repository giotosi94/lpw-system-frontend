import LineaStructure, { getAreas, cloneAreas, structureCounts } from '../components/settings/LineaStructure'
import React, { useState, useEffect } from 'react'
import { Settings, Plus, Edit2, Trash2, Eye, EyeOff, X, Save, Search, GripVertical, ChevronRight, ChevronDown, Info, Factory, Cpu, Upload, Copy, CopyPlus } from 'lucide-react'
import api from '../services/api'
import UserPicker from '../components/UserPicker'
import EconomicDriversSettings from '../components/settings/EconomicDriversSettings'
import { CHECKLIST_GEMBA_QUICK, CHECKLIST_GEMBA_STANDARD } from '../components/kaizen/GembaChecklist'

const CHECKLIST_DEFAULTS = {
  checklist_gemba_quick: CHECKLIST_GEMBA_QUICK,
  checklist_gemba_standard: CHECKLIST_GEMBA_STANDARD,
}

const SECTIONS = [
  { id: 'economia', label: 'Driver economici', tabs: [{ id: 'economic_drivers', label: 'Driver annuali', color: 'indigo', isEconomicDrivers: true, description: 'Importazione annuale costi scarto e rework con associazione alle linee', usedIn: ['Saving Major Kaizen'] }] },
  {
    id: 'struttura',
    label: 'Struttura Aziendale',
    color: 'indigo',
    tabs: [
      {
        id: 'pillars',
        label: 'Pillars',
        color: 'indigo',
        isPillar: true,
        description: 'Pilastri TPM Lindt (FI, AM, PM, QM, ecc.)',
        usedIn: ['Kaizen', '5 Step KPI Management', 'Master Plan', 'Action Plan (transitivo)'],
      },
      {
        id: 'reparti_linee',
        label: 'Reparti / Linee / Aree',
        color: 'indigo',
        isRepartiTree: true,
        description: 'Struttura gerarchica della fabbrica: reparto, linea, area, macchina e componenti',
        usedIn: ['Action Plan', 'Kaizen', 'Documenti', 'Filtri'],
      },
    ],
  },
  {
    id: 'action_plan',
    label: 'Action Plan',
    color: 'green',
    tabs: [
      {
        id: 'stato_ap',
        label: 'Stato',
        color: 'green',
        description: 'Stati del flusso di lavoro Action Plan',
        usedIn: ['Form Action Plan', 'Kanban board', 'Filtri'],
      },
    ],
  },
  {
    id: 'kaizen',
    label: 'Kaizen',
    color: 'red',
    tabs: [
      {
        id: 'categorie_perdita',
        label: 'Categoria e perdite',
        color: 'red',
        isCategoriePerdite: true,
        description: 'Categorie con le perdite collegate. Nel Kaizen la Perdita si sceglie dopo la Categoria.',
        usedIn: ['Kaizen (Categoria e Perdita)', 'Action Plan (Categoria)', 'Filtri Kaizen e Action Plan'],
      },
      {
        id: 'argomenti',
        label: 'Argomenti / Tag',
        color: 'pink',
        description: 'Tag trasversali per hashtag in Kaizen e Action Plan',
        usedIn: ['Kaizen (hashtag)', 'Action Plan (tag)', 'Ricerca globale'],
      },
      {
        id: 'checklist_gemba_quick',
        label: 'Checklist Gemba Quick',
        color: 'red',
        description: 'Domande della checklist Gemba del Quick Kaizen.',
        usedIn: ['Quick Kaizen (Passo 2 - Gemba)'],
      },
      {
        id: 'checklist_gemba_standard',
        label: 'Checklist Gemba Standard/Major',
        color: 'red',
        description: 'Domande della checklist Gemba dello Standard/Major Kaizen.',
        usedIn: ['Standard/Major Kaizen (3 - Gemba)'],
      },
    ],
  },
  {
    id: 'documenti',
    label: 'Documenti',
    color: 'purple',
    tabs: [
      {
        id: 'categorie_documento',
        label: 'Categorie Documenti',
        color: 'purple',
        description: 'Categorizzazione dei documenti OPL/SOP/WI',
        usedIn: ['Documenti', 'Filtri Document Manager'],
      },
    ],
  },
  {
    id: 'meetings',
    label: 'Meetings',
    color: 'orange',
    tabs: [
      {
        id: 'tipi_meeting',
        label: 'Tipi di Meeting',
        color: 'orange',
        description: 'Tipologie configurabili di Meeting/Dashboard (es. PCS Daily, Steering, Weekly Review)',
        usedIn: ['Form Nuova Dashboard', 'Filtri Meetings'],
      },
    ],
  },
  {
    id: 'segnalazioni',
    label: 'Segnalazioni',
    color: 'red',
    tabs: [
      {
        id: 'categoria_segnalazione_sicurezza',
        label: 'Categorie Sicurezza',
        color: 'red',
        description: 'Categorie configurabili per le segnalazioni di sicurezza (es. Rischio meccanico, Caduta, Elettrico, DPI)',
        usedIn: ['Form Segnalazione Sicurezza (campo "Categoria")'],
      },
      {
        id: 'parte_corpo_segnalazione',
        label: 'Parti del corpo',
        color: 'red',
        description: 'Parti del corpo coinvolte (es. Mano, Occhi, Schiena, Piede)',
        usedIn: ['Gestione segnalazione Sicurezza (solo responsabili)'],
      },
      {
        id: 'tipo_lesione_segnalazione',
        label: 'Tipo di lesione',
        color: 'red',
        description: 'Tipi di lesione (es. Taglio, Contusione, Ustione, Distorsione)',
        usedIn: ['Gestione segnalazione Sicurezza (solo responsabili)'],
      },
      {
        id: 'categoria_segnalazione_ambiente',
        label: 'Categorie Ambiente',
        color: 'green',
        description: 'Categorie configurabili per le segnalazioni di ambiente (es. Sversamento, Rifiuti, Emissioni, Rumore)',
        usedIn: ['Form Segnalazione Ambiente (campo "Categoria")'],
      },
      {
        id: 'segnalazioni_responsabili',
        label: 'Responsabili',
        color: 'red',
        isSegnalazioniResponsabili: true,
        description: 'Utenti che ricevono e gestiscono le segnalazioni. Se non è indicato nessuno, le segnalazioni vanno agli amministratori.',
        usedIn: ['Notifiche nuove segnalazioni', 'Gestione e chiusura segnalazioni'],
      },
    ],
  },
]

const TAB_ACTIVE = 'bg-primary bg-opacity-10 text-primary border-primary'

const SECTION_BG = 'bg-gray-50'

const ALL_TABS = SECTIONS.flatMap(s => s.tabs)

export default function SettingsPage() {
  const [activeTabId, setActiveTabId] = useState(ALL_TABS[0].id)
  const [stats, setStats] = useState({})

  useEffect(() => { loadStats() }, [])

  async function loadStats() {
    try {
      const res = await api.get('/configurazioni/stats')
      setStats(res.data)
    } catch (err) { console.error(err) }
  }

  const currentTab = ALL_TABS.find(t => t.id === activeTabId)

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <Settings size={28} /> Settings
        </h1>
        <p className="text-gray-500 text-sm">
          Configura tutte le voci di sistema raggruppate per dominio
        </p>
      </div>

      <div className="grid grid-cols-12 gap-4">
        <div className="col-span-12 md:col-span-3 lg:col-span-3">
          <div className="bg-white rounded-lg shadow-sm overflow-hidden sticky top-4">
            {SECTIONS.map(section => (
              <div key={section.id} className="border-b last:border-b-0">
                <div className={`px-3 py-2 ${SECTION_BG} border-l-4 border-gray-300`}>
                  <div className="text-xs font-bold uppercase tracking-wide text-gray-600">
                    {section.label}
                  </div>
                </div>
                <div className="py-1">
                  {section.tabs.map(tab => {
                    const isActive = activeTabId === tab.id
                    const count = stats[tab.id]?.attive || 0
                    const totale = stats[tab.id]?.totale || 0
                    return (
                      <button
                        key={tab.id}
                        onClick={() => setActiveTabId(tab.id)}
                        className={`w-full px-3 py-2 flex items-center justify-between gap-2 text-sm transition-all ${
                          isActive
                            ? `${TAB_ACTIVE} font-semibold border-l-2`
                            : 'text-gray-600 hover:bg-gray-50 border-l-2 border-transparent'
                        }`}
                      >
                        <span className="truncate">{tab.label}</span>
                        <div className="flex items-center gap-1 flex-shrink-0">
                          {totale > 0 && (
                            <span className={`text-xs px-1.5 py-0.5 rounded-full ${
                              isActive ? 'bg-white bg-opacity-70' : 'bg-gray-200 text-gray-600'
                            }`}>
                              {count}
                            </span>
                          )}
                          {isActive && <ChevronRight size={14} />}
                        </div>
                      </button>
                    )
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="col-span-12 md:col-span-9 lg:col-span-9 space-y-4">
          <div className="p-4 rounded-lg border-l-4 bg-primary bg-opacity-10 border-primary text-gray-700">
            <div className="flex items-start gap-3">
              <Info size={20} className="flex-shrink-0 mt-0.5" />
              <div className="flex-1">
                <div className="font-bold text-base mb-1">{currentTab.label}</div>
                <p className="text-sm mb-2">{currentTab.description}</p>
                <div className="text-xs">
                  <div className="font-semibold uppercase opacity-70 mb-0.5">Usato in:</div>
                  <ul className="list-disc list-inside ml-1 space-y-0.5">
                    {currentTab.usedIn.map((u, i) => <li key={i}>{u}</li>)}
                  </ul>
                </div>
              </div>
            </div>
          </div>

          {currentTab.isEconomicDrivers ? (
              <EconomicDriversSettings />
            ) : currentTab.isPillar ? (
            <PillarsManager onChange={loadStats} />
          ) : currentTab.isRepartiTree ? (
            <RepartiTreePlaceholder />
          ) : currentTab.isCategoriePerdite ? (
            <CategoriePerditeManager onChange={loadStats} />
          ) : currentTab.isSegnalazioniResponsabili ? (
            <SegnalazioniResponsabili />
          ) : (
            <ConfigManager
              key={currentTab.id}
              tipo={currentTab.id}
              label={currentTab.label}
              color={currentTab.color}
              onChange={loadStats}
            />
          )}
        </div>
      </div>
    </div>
  )
}

// ──────────────────────────────────────────────────────────
// REPARTI TREE
// ──────────────────────────────────────────────────────────
function SegnalazioniResponsabili() {
  const [values, setValues] = useState({ Sicurezza: [], Ambiente: [] })
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [dirty, setDirty] = useState(false)
  const [message, setMessage] = useState('')

  useEffect(() => {
    api.get('/segnalazioni/responsabili/config')
      .then(res => setValues({ Sicurezza: res.data?.Sicurezza || [], Ambiente: res.data?.Ambiente || [] }))
      .catch(err => setMessage(err.response?.data?.detail || 'Responsabili non disponibili'))
      .finally(() => setLoading(false))
  }, [])

  const change = (tipo, selected) => {
    const list = Array.isArray(selected) ? selected : []
    setValues(current => (tipo === 'Sicurezza' ? { ...current, Sicurezza: list } : { ...current, Ambiente: list }))
    setDirty(true)
    setMessage('')
  }

  const save = async () => {
    setSaving(true)
    try {
      const res = await api.put('/segnalazioni/responsabili/config', {
        Sicurezza: values.Sicurezza.map(item => item.id),
        Ambiente: values.Ambiente.map(item => item.id),
      })
      setValues({ Sicurezza: res.data?.Sicurezza || [], Ambiente: res.data?.Ambiente || [] })
      setDirty(false)
      setMessage('Salvato')
    } catch (err) {
      setMessage(err.response?.data?.detail || err.message)
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <div className="bg-white rounded-lg shadow-sm p-12 text-center text-gray-400">Caricamento...</div>

  return (
    <div className="bg-white rounded-lg shadow-sm p-4 space-y-4">
      {['Sicurezza', 'Ambiente'].map(tipo => (
        <div key={tipo}>
          <label className="block text-sm font-medium mb-1">
            {tipo}
            <span className="text-xs text-gray-500 font-normal ml-1">({(tipo === 'Sicurezza' ? values.Sicurezza : values.Ambiente).length})</span>
          </label>
          <UserPicker
            value={tipo === 'Sicurezza' ? values.Sicurezza : values.Ambiente}
            onChange={selected => change(tipo, selected)}
            mode="multi"
            placeholder="Aggiungi utenti..."
          />
        </div>
      ))}
      <div className="flex justify-end items-center gap-3 pt-3 border-t">
        {message && <span role="status" className="text-sm text-gray-600">{message}</span>}
        <button
          type="button"
          onClick={save}
          disabled={saving || !dirty}
          className="px-5 py-2 bg-primary text-white rounded-lg text-sm hover:bg-primary-light disabled:opacity-50 flex items-center gap-2"
        >
          <Save size={16} /> {saving ? 'Salvataggio...' : 'Salva'}
        </button>
      </div>
    </div>
  )
}

function RepartiTreePlaceholder() {
  const [reparti, setReparti] = useState([])
  const [loading, setLoading] = useState(true)
  const [expandedReparti, setExpandedReparti] = useState(new Set())
  const [expandedLinee, setExpandedLinee] = useState(new Set())
  const [showRepartoForm, setShowRepartoForm] = useState(false)
  const [editingReparto, setEditingReparto] = useState(null)
  const [search, setSearch] = useState('')
  const [showInactive, setShowInactive] = useState(false)

  useEffect(() => { load() }, [])

  async function load() {
    try {
      const res = await api.get('/reparti/?include_inactive=true')
      setReparti(res.data)
    } catch (err) {
      const detail = err.response?.data?.detail
      let msg = err.message
      if (typeof detail === 'string') msg = detail
      else if (Array.isArray(detail)) msg = detail.map(d => `${d.loc?.join('.')}: ${d.msg}`).join('\n')
      else if (detail) msg = JSON.stringify(detail)
      alert('Errore: ' + msg)
      console.error('Errore completo:', err.response?.data)
    } finally {
      setLoading(false)
    }
  }

  function toggleReparto(id) {
    setExpandedReparti(prev => {
      const next = new Set(prev)
      next.has(id) ? next.delete(id) : next.add(id)
      return next
    })
  }

  function toggleLinea(key) {
    setExpandedLinee(prev => {
      const next = new Set(prev)
      next.has(key) ? next.delete(key) : next.add(key)
      return next
    })
  }

  async function handleToggleAttivoReparto(reparto) {
    if (reparto.attivo) {
      if (!confirm(`Disattivare il reparto "${reparto.nome}"?\n\nNon verrà eliminato: resta salvato con linee e macchine e potrai riattivarlo da "Mostra disattivati".`)) return
    }
    try {
      await api.put(`/reparti/${reparto._id}`, { attivo: !reparto.attivo })
      load()
    } catch (err) { alert('Errore: ' + err.message) }
  }

  const inactiveCount = reparti.filter(r => r.attivo === false).length
  const visibili = showInactive ? reparti : reparti.filter(r => r.attivo !== false)

  const filtered = search.trim()
    ? visibili.filter(r =>
        r.nome?.toLowerCase().includes(search.toLowerCase()) ||
        r.codice?.toLowerCase().includes(search.toLowerCase()) ||
        r.linee?.some(l =>
          l.nome?.toLowerCase().includes(search.toLowerCase()) ||
          getAreas(l).some(area => [area.nome, ...(area.macchine || []).flatMap(machine => [machine.nome, ...(machine.componenti || []).map(component => component.nome)])].some(value => String(value || '').toLowerCase().includes(search.toLowerCase())))
        )
      )
    : visibili

  const totLinee = reparti.reduce((sum, r) => sum + (r.linee?.length || 0), 0)
  const totMacchine = reparti.reduce(
    (sum, r) => sum + (r.linee?.reduce((s, l) => s + structureCounts(l).machines, 0) || 0),
    0
  )

  return (
    <div className="bg-white rounded-lg shadow-sm">
      <div className="p-4 border-b flex justify-between items-center gap-3">
        <div className="relative flex-1 max-w-md">
          <Search size={16} className="absolute left-3 top-2.5 text-gray-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cerca reparto, linea, area o macchina..."
            className="w-full pl-9 pr-3 py-2 border rounded-lg text-sm"
          />
        </div>
        <div className="flex items-center gap-3">
          {inactiveCount > 0 && (
            <label className="flex items-center gap-2 text-xs text-gray-600 cursor-pointer whitespace-nowrap">
              <input type="checkbox" checked={showInactive} onChange={e => setShowInactive(e.target.checked)} className="w-4 h-4" />
              Mostra disattivati ({inactiveCount})
            </label>
          )}
          <div className="text-xs text-gray-500 flex gap-3">
            <span>{reparti.length} Reparti</span>
            <span>{totLinee} Linee</span>
            <span>{totMacchine} Macchine</span>
          </div>
          <button
            onClick={() => { setEditingReparto(null); setShowRepartoForm(true) }}
            className="bg-primary text-white px-4 py-2 rounded-lg flex items-center gap-2 hover:bg-primary-light text-sm font-medium"
          >
            <Plus size={16} /> Aggiungi Reparto
          </button>
        </div>
      </div>

      {loading ? (
        <div className="p-12 text-center text-gray-400">Caricamento...</div>
      ) : filtered.length === 0 ? (
        <div className="p-12 text-center">
          <p className="text-gray-500 mb-3">
            {search ? 'Nessun risultato' : 'Nessun reparto configurato'}
          </p>
          {!search && (
            <button
              onClick={() => { setEditingReparto(null); setShowRepartoForm(true) }}
              className="text-primary hover:underline"
            >
              + Aggiungi il primo Reparto
            </button>
          )}
        </div>
      ) : (
        <div className="p-3 space-y-2">
          {filtered.map(reparto => (
            <RepartoCard
              key={reparto._id}
              reparto={reparto}
              allReparti={reparti}
              expanded={expandedReparti.has(reparto._id)}
              onToggle={() => toggleReparto(reparto._id)}
              expandedLinee={expandedLinee}
              onToggleLinea={toggleLinea}
              onEdit={() => { setEditingReparto(reparto); setShowRepartoForm(true) }}
              onToggleAttivo={() => handleToggleAttivoReparto(reparto)}
              onChange={load}
            />
          ))}
        </div>
      )}

      {showRepartoForm && (
        <RepartoFormModal
          reparto={editingReparto}
          onClose={() => { setShowRepartoForm(false); setEditingReparto(null) }}
          onSaved={() => { setShowRepartoForm(false); setEditingReparto(null); load() }}
        />
      )}
    </div>
  )
}

function genLocalId() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID()
  return String(Date.now()) + Math.random().toString(16).slice(2)
}

function RepartoCard({ reparto, allReparti = [], expanded, onToggle, expandedLinee, onToggleLinea, onEdit, onToggleAttivo, onChange }) {
  const [showLineaForm, setShowLineaForm] = useState(false)
  const [editingLinea, setEditingLinea] = useState(null)
  const [draggedLineaId, setDraggedLineaId] = useState(null)
  const [dragEnabledLineaId, setDragEnabledLineaId] = useState(null)
  const [dragOverLineaId, setDragOverLineaId] = useState(null)
  const linee = reparto.linee || []
  const totMacchine = linee.reduce((s, l) => s + structureCounts(l).machines, 0)

  async function saveLineeOrder(newLinee) {
    try {
      await api.put(`/reparti/${reparto._id}`, {
        nome: reparto.nome,
        codice: reparto.codice,
        descrizione: reparto.descrizione,
        attivo: reparto.attivo,
        linee: newLinee,
      })
      onChange()
    } catch (err) {
      alert('Errore riordino: ' + (err.response?.data?.detail || err.message))
    }
  }

  function resetLineaDrag() {
    setDraggedLineaId(null)
    setDragEnabledLineaId(null)
    setDragOverLineaId(null)
  }

  function handleLineaDrop(targetId) {
    if (!draggedLineaId || draggedLineaId === targetId) { resetLineaDrag(); return }
    const from = linee.findIndex(l => l.id === draggedLineaId)
    const to = linee.findIndex(l => l.id === targetId)
    if (from === -1 || to === -1) { resetLineaDrag(); return }
    const reordered = [...linee]
    const [moved] = reordered.splice(from, 1)
    reordered.splice(to, 0, moved)
    resetLineaDrag()
    saveLineeOrder(reordered)
  }

  async function handleDuplicateLinea(linea) {
    const clonedMacchine = (linea.macchine || []).map(m => ({ ...m, id: genLocalId(), carl_code: '', componenti: (m.componenti || []).map(c => ({ ...c, id: genLocalId() })) }))
    try {
      await api.post(`/reparti/${reparto._id}/linee`, {
        nome: `${linea.nome} (copia)`,
        codice: '',
        descrizione: linea.descrizione || '',
        attivo: true,
        macchine: clonedMacchine,
      })
      onChange()
    } catch (err) {
      alert('Errore duplicazione: ' + (err.response?.data?.detail || err.message))
    }
  }

  async function handleDeleteLinea(linea) {
    if (!confirm(`Eliminare la linea "${linea.nome}" e tutte le sue aree, macchine e componenti?`)) return
    try {
      await api.delete(`/reparti/${reparto._id}/linee/${linea.id}`)
      onChange()
    } catch (err) {
      alert('Errore: ' + (err.response?.data?.detail || err.message))
    }
  }

  return (
    <div className={`border rounded-lg overflow-hidden transition-all ${!reparto.attivo ? 'opacity-60' : ''}`}>
      <div className="bg-indigo-50 border-l-4 border-indigo-500 px-3 py-2 flex items-center gap-2">
        <button onClick={onToggle} className="p-1 hover:bg-indigo-100 rounded">
          {expanded ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
        </button>
        <Factory size={20} className="text-indigo-600 flex-shrink-0" />
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="font-bold text-indigo-900">{reparto.nome}</span>
            {reparto.codice && (
              <span className="font-mono text-xs px-1.5 py-0.5 bg-indigo-200 text-indigo-700 rounded">
                {reparto.codice}
              </span>
            )}
            <span className="text-xs text-gray-500">
              {linee.length} linee, {totMacchine} macchine
            </span>
            {!reparto.attivo && (
              <span className="text-[10px] px-1.5 py-0.5 bg-gray-200 text-gray-600 rounded font-medium uppercase">
                Disattivato
              </span>
            )}
          </div>
          {reparto.descrizione && (
            <div className="text-xs text-gray-600 truncate">{reparto.descrizione}</div>
          )}
        </div>
        <div className="flex items-center gap-1 flex-shrink-0">
          <button onClick={onEdit} className="p-1 hover:bg-yellow-100 rounded text-yellow-600" title="Modifica">
            <Edit2 size={14} />
          </button>
          <button
            type="button"
            onClick={onToggleAttivo}
            className={`px-2 py-1 rounded text-xs font-medium ${reparto.attivo ? 'text-gray-600 hover:bg-white' : 'text-green-700 hover:bg-green-100'}`}
          >
            {reparto.attivo ? 'Disattiva' : 'Riattiva'}
          </button>
        </div>
      </div>

      {expanded && (
        <div className="p-3 bg-white space-y-1.5">
          {linee.length === 0 ? (
            <div className="text-center py-4 text-xs text-gray-400 italic">
              Nessuna linea
            </div>
          ) : (
            linee.map(linea => (
              <div
                key={linea.id}
                draggable={dragEnabledLineaId === linea.id}
                onDragStart={(e) => { e.stopPropagation(); setDraggedLineaId(linea.id) }}
                onDragEnter={() => { if (draggedLineaId && draggedLineaId !== linea.id) setDragOverLineaId(linea.id) }}
                onDragOver={(e) => { if (draggedLineaId) e.preventDefault() }}
                onDrop={(e) => { e.stopPropagation(); handleLineaDrop(linea.id) }}
                onDragEnd={resetLineaDrag}
                className={`rounded transition-all ${draggedLineaId === linea.id ? 'opacity-40' : ''} ${dragOverLineaId === linea.id ? 'border-t-2 border-indigo-500 pt-1' : ''}`}
              >
                <LineaCard
                  reparto={reparto}
                  allReparti={allReparti}
                  linea={linea}
                  onGrabStart={() => setDragEnabledLineaId(linea.id)}
                  onGrabEnd={() => setDragEnabledLineaId(null)}
                  expanded={expandedLinee.has(`${reparto._id}_${linea.id}`)}
                  onToggle={() => onToggleLinea(`${reparto._id}_${linea.id}`)}
                  onEdit={() => { setEditingLinea(linea); setShowLineaForm(true) }}
                  onDelete={() => handleDeleteLinea(linea)}
                  onDuplicate={() => handleDuplicateLinea(linea)}
                  onChange={onChange}
                />
              </div>
            ))
          )}
          <button
            onClick={() => { setEditingLinea(null); setShowLineaForm(true) }}
            className="w-full text-xs text-blue-600 hover:bg-blue-50 py-1.5 rounded border-2 border-dashed border-blue-200 flex items-center justify-center gap-1"
          >
            <Plus size={14} /> Aggiungi Linea
          </button>
        </div>
      )}

      {showLineaForm && (
        <LineaFormModal
          reparto={reparto}
          linea={editingLinea}
          onClose={() => { setShowLineaForm(false); setEditingLinea(null) }}
          onSaved={() => { setShowLineaForm(false); setEditingLinea(null); onChange() }}
        />
      )}
    </div>
  )
}

function LineaCard({ reparto, allReparti = [], linea, expanded, onToggle, onEdit, onDelete, onDuplicate, onChange, onGrabStart, onGrabEnd }) {
  const counts = structureCounts(linea)
  return <div className={`border-l-2 border-blue-300 ml-2 rounded ${linea.attivo === false ? 'opacity-60' : ''}`}>
    <div className="bg-blue-50 px-3 py-2 flex items-center gap-2 rounded-r">
      <GripVertical size={14} className="text-blue-400 cursor-grab shrink-0" onMouseDown={onGrabStart} onMouseUp={onGrabEnd} />
      <button type="button" onClick={onToggle} aria-label="Espandi linea" className="p-1">{expanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}</button>
      <div className="flex-1 min-w-0"><span className="font-medium text-blue-900 text-sm">{linea.nome}</span>{linea.codice && <span className="ml-2 font-mono text-xs">{linea.codice}</span>}<span className="ml-2 text-xs text-gray-500">{counts.areas} aree · {counts.machines} macchine</span>{linea.carl_code && <span className="ml-2 text-xs">CARL {linea.carl_code}</span>}</div>
      <button type="button" onClick={onDuplicate} title="Duplica linea" className="p-1"><CopyPlus size={13} /></button>
      <button type="button" onClick={onEdit} title="Modifica linea" className="p-1"><Edit2 size={13} /></button>
      <button type="button" onClick={onDelete} title="Elimina linea" className="p-1 text-red-600"><Trash2 size={13} /></button>
    </div>
    {expanded && <LineaStructure reparto={reparto} linea={linea} allReparti={allReparti} onChange={onChange} />}
  </div>
}
function RepartoFormModal({ reparto, onClose, onSaved }) {
  const [form, setForm] = useState({
    nome: reparto?.nome || '',
    codice: reparto?.codice || '',
    descrizione: reparto?.descrizione || '',
    attivo: reparto?.attivo !== false,
  })
  const [saving, setSaving] = useState(false)

  async function handleSubmit(e) {
    e.preventDefault()
    if (!form.nome.trim()) return alert('Nome obbligatorio')
    setSaving(true)
    try {
      if (reparto?._id) {
        await api.put(`/reparti/${reparto._id}`, form)
      } else {
        await api.post('/reparti/', { ...form, linee: [] })
      }
      onSaved()
    } catch (err) {
      alert('Errore: ' + (err.response?.data?.detail || err.message))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-md">
        <div className="bg-indigo-600 text-white px-5 py-3 flex justify-between items-center">
          <h2 className="font-semibold">{reparto ? 'Modifica Reparto' : 'Nuovo Reparto'}</h2>
          <button onClick={onClose}><X size={20} /></button>
        </div>
        <form onSubmit={handleSubmit} className="p-5 space-y-3">
          <div>
            <label className="block text-sm font-medium mb-1">Nome <span className="text-red-500">*</span></label>
            <input required autoFocus value={form.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Codice</label>
            <input value={form.codice} onChange={(e) => setForm({ ...form, codice: e.target.value.toUpperCase() })} className="w-full border rounded-lg px-3 py-2 font-mono" />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Descrizione</label>
            <textarea value={form.descrizione} onChange={(e) => setForm({ ...form, descrizione: e.target.value })} rows={2} className="w-full border rounded-lg px-3 py-2 text-sm" />
          </div>
          <label className="flex items-center gap-2 p-2 bg-blue-50 rounded-lg cursor-pointer">
            <input type="checkbox" checked={form.attivo} onChange={(e) => setForm({ ...form, attivo: e.target.checked })} className="w-4 h-4" />
            <span className="text-sm">Attivo</span>
          </label>
          <div className="flex justify-end gap-2 pt-3 border-t">
            <button type="button" onClick={onClose} className="px-4 py-2 border rounded-lg">Annulla</button>
            <button type="submit" disabled={saving} className="px-6 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:opacity-50 flex items-center gap-2">
              <Save size={16} />
              {saving ? 'Salvataggio...' : (reparto ? 'Salva' : 'Crea')}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

function LineaFormModal({ reparto, linea, onClose, onSaved }) {
  const [form, setForm] = useState({
    nome: linea?.nome || '',
    codice: linea?.codice || '',
    carl_code: linea?.carl_code || '',
    descrizione: linea?.descrizione || '',
    attivo: linea?.attivo !== false,
  })
  const [saving, setSaving] = useState(false)

  async function handleSubmit(e) {
    e.preventDefault()
    if (!form.nome.trim()) return alert('Nome obbligatorio')
    setSaving(true)
    try {
      if (linea?.id) {
        await api.put(`/reparti/${reparto._id}/linee/${linea.id}`, {
          ...form, id: linea.id, macchine: linea.macchine || [], aree: linea.aree ?? null,
        })
      } else {
        await api.post(`/reparti/${reparto._id}/linee`, { ...form, macchine: [] })
      }
      onSaved()
    } catch (err) {
      alert('Errore: ' + (err.response?.data?.detail || err.message))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-md">
        <div className="bg-blue-600 text-white px-5 py-3 flex justify-between items-center">
          <h2 className="font-semibold">{linea ? 'Modifica Linea' : 'Nuova Linea'} in {reparto.nome}</h2>
          <button onClick={onClose}><X size={20} /></button>
        </div>
        <form onSubmit={handleSubmit} className="p-5 space-y-3">
          <div>
            <label className="block text-sm font-medium mb-1">Nome <span className="text-red-500">*</span></label>
            <input required autoFocus value={form.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Codice</label>
            <input value={form.codice} onChange={(e) => setForm({ ...form, codice: e.target.value.toUpperCase() })} className="w-full border rounded-lg px-3 py-2 font-mono" />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Codice CARL</label>
            <input value={form.carl_code} onChange={(e) => setForm({ ...form, carl_code: e.target.value.toUpperCase().trim() })} placeholder="Es. MOD_BINDLER16" className="w-full border rounded-lg px-3 py-2 font-mono" />
            <p className="text-xs text-gray-500 mt-1">Codice della posizione nell'albero CARL (Punto principale): collega i cartellini della linea.</p>
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Descrizione</label>
            <textarea value={form.descrizione} onChange={(e) => setForm({ ...form, descrizione: e.target.value })} rows={2} className="w-full border rounded-lg px-3 py-2 text-sm" />
          </div>
          <label className="flex items-center gap-2 p-2 bg-blue-50 rounded-lg cursor-pointer">
            <input type="checkbox" checked={form.attivo} onChange={(e) => setForm({ ...form, attivo: e.target.checked })} className="w-4 h-4" />
            <span className="text-sm">Attiva</span>
          </label>
          <div className="flex justify-end gap-2 pt-3 border-t">
            <button type="button" onClick={onClose} className="px-4 py-2 border rounded-lg">Annulla</button>
            <button type="submit" disabled={saving} className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 flex items-center gap-2">
              <Save size={16} />
              {saving ? 'Salvataggio...' : (linea ? 'Salva' : 'Crea')}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

function CategoriePerditeManager({ onChange }) {
  const [categorie, setCategorie] = useState([])
  const [perdite, setPerdite] = useState([])
  const [loading, setLoading] = useState(true)
  const [expanded, setExpanded] = useState(new Set())
  const [form, setForm] = useState(null)

  useEffect(() => { load() }, [])

  async function load() {
    setLoading(true)
    try {
      const [cat, per] = await Promise.all([
        api.get('/configurazioni/?tipo=categorie_perdita'),
        api.get('/configurazioni/?tipo=perdita_kaizen'),
      ])
      setCategorie(cat.data || [])
      setPerdite(per.data || [])
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  function toggle(id) {
    setExpanded(prev => {
      const next = new Set(prev)
      next.has(id) ? next.delete(id) : next.add(id)
      return next
    })
  }

  async function save() {
    if (!form?.label.trim()) return
    const payload = {
      tipo: form.tipo,
      label: form.label.trim(),
      attivo: form.attivo,
      ...(form.tipo === 'perdita_kaizen' ? { parent_id: form.parent_id, parent_tipo: 'categorie_perdita' } : {}),
    }
    try {
      if (form._id) await api.put(`/configurazioni/${form._id}`, payload)
      else await api.post('/configurazioni/', payload)
      if (form.parent_id) setExpanded(prev => new Set(prev).add(form.parent_id))
      setForm(null)
      await load()
      onChange?.()
    } catch (err) {
      alert('Errore: ' + (err.response?.data?.detail || err.message))
    }
  }

  async function remove(item, isCategoria) {
    const figli = isCategoria ? perdite.filter(p => p.parent_id === item._id) : []
    const msg = figli.length
      ? `Eliminare la categoria "${item.label}" e le sue ${figli.length} perdite?`
      : `Eliminare "${item.label}"?`
    if (!confirm(msg)) return
    try {
      for (const figlio of figli) await api.delete(`/configurazioni/${figlio._id}`)
      await api.delete(`/configurazioni/${item._id}`)
      await load()
      onChange?.()
    } catch (err) {
      alert('Errore: ' + (err.response?.data?.detail || err.message))
    }
  }

  async function toggleAttivo(item) {
    try {
      await api.patch(`/configurazioni/${item._id}/toggle`)
      await load()
      onChange?.()
    } catch (err) {
      alert('Errore: ' + err.message)
    }
  }

  const rowButtons = (item, isCategoria) => (
    <div className="flex items-center gap-1 flex-shrink-0">
      <button type="button" onClick={() => toggleAttivo(item)} title={item.attivo ? 'Disattiva' : 'Attiva'} className="p-1 rounded hover:bg-gray-100">
        {item.attivo ? <Eye size={14} /> : <EyeOff size={14} />}
      </button>
      <button type="button" onClick={() => setForm({ _id: item._id, tipo: isCategoria ? 'categorie_perdita' : 'perdita_kaizen', label: item.label, attivo: item.attivo !== false, parent_id: item.parent_id || null })} title="Modifica" className="p-1 rounded hover:bg-gray-100 text-gray-600">
        <Edit2 size={14} />
      </button>
      <button type="button" onClick={() => remove(item, isCategoria)} title="Elimina" className="p-1 rounded hover:bg-red-50 text-red-600">
        <Trash2 size={14} />
      </button>
    </div>
  )

  return (
    <div className="bg-white rounded-lg shadow-sm">
      <div className="p-4 border-b flex justify-end">
        <button
          type="button"
          onClick={() => setForm({ tipo: 'categorie_perdita', label: '', attivo: true, parent_id: null })}
          className="bg-primary text-white px-4 py-2 rounded-lg flex items-center gap-2 hover:bg-primary-light text-sm font-medium"
        >
          <Plus size={16} /> Aggiungi categoria
        </button>
      </div>
      {loading ? (
        <div className="p-12 text-center text-gray-400">Caricamento...</div>
      ) : categorie.length === 0 ? (
        <div className="p-12 text-center text-gray-500">Nessuna categoria configurata</div>
      ) : (
        <div className="p-3 space-y-2">
          {categorie.map(cat => {
            const figli = perdite.filter(p => p.parent_id === cat._id)
            const open = expanded.has(cat._id)
            return (
              <div key={cat._id} className={`border rounded-lg ${cat.attivo === false ? 'opacity-60' : ''}`}>
                <div className="flex items-center gap-2 px-3 py-2 bg-gray-50 rounded-t-lg">
                  <button type="button" onClick={() => toggle(cat._id)} aria-expanded={open} className="p-1 rounded hover:bg-gray-200">
                    {open ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                  </button>
                  <span className="flex-1 min-w-0 truncate font-medium">{cat.label}</span>
                  <span className="text-xs text-gray-500">{figli.length} perdite</span>
                  {rowButtons(cat, true)}
                </div>
                {open && (
                  <div className="px-3 py-2 space-y-1">
                    {figli.length === 0 && <div className="text-xs text-gray-400 py-1 pl-8">Nessuna perdita</div>}
                    {figli.map(per => (
                      <div key={per._id} className={`flex items-center gap-2 pl-8 py-1 border-b last:border-0 ${per.attivo === false ? 'opacity-60' : ''}`}>
                        <span className="flex-1 min-w-0 truncate text-sm">{per.label}</span>
                        {rowButtons(per, false)}
                      </div>
                    ))}
                    <button
                      type="button"
                      onClick={() => setForm({ tipo: 'perdita_kaizen', label: '', attivo: true, parent_id: cat._id })}
                      className="ml-8 mt-1 text-xs text-primary hover:underline flex items-center gap-1"
                    >
                      <Plus size={12} /> Aggiungi perdita
                    </button>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}
      {form && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-md">
            <div className="bg-primary text-white px-5 py-3 flex justify-between items-center rounded-t-lg">
              <h2 className="font-semibold">
                {form._id ? 'Modifica' : 'Nuova'} {form.tipo === 'perdita_kaizen' ? 'perdita' : 'categoria'}
              </h2>
              <button type="button" onClick={() => setForm(null)}><X size={20} /></button>
            </div>
            <form onSubmit={event => { event.preventDefault(); save() }} className="p-5 space-y-3">
              {form.tipo === 'perdita_kaizen' && (
                <label className="block text-sm">
                  <span className="block font-medium mb-1">Categoria</span>
                  <select value={form.parent_id || ''} onChange={event => setForm({ ...form, parent_id: event.target.value })} className="w-full border rounded-lg px-3 py-2">
                    {categorie.map(cat => <option key={cat._id} value={cat._id}>{cat.label}</option>)}
                  </select>
                </label>
              )}
              <label className="block text-sm">
                <span className="block font-medium mb-1">Nome</span>
                <input required autoFocus value={form.label} onChange={event => setForm({ ...form, label: event.target.value })} className="w-full border rounded-lg px-3 py-2" />
              </label>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={form.attivo} onChange={event => setForm({ ...form, attivo: event.target.checked })} />
                Attivo
              </label>
              <div className="flex justify-end gap-2 pt-3 border-t">
                <button type="button" onClick={() => setForm(null)} className="px-4 py-2 border rounded-lg">Annulla</button>
                <button type="submit" disabled={!form.label.trim()} className="px-6 py-2 bg-primary text-white rounded-lg hover:bg-primary-light disabled:opacity-50 flex items-center gap-2">
                  <Save size={16} /> Salva
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

function ConfigManager({ tipo, label, color, onChange }) {
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing] = useState(null)

  useEffect(() => { load() }, [tipo, search])

  async function load() {
    setLoading(true)
    try {
      const params = new URLSearchParams({ tipo })
      if (search) params.append('search', search)
      const res = await api.get(`/configurazioni/?${params.toString()}`)
      setItems(res.data)
    } catch (err) { console.error(err) }
    finally { setLoading(false) }
  }

  async function handleDelete(id, itemLabel) {
    if (!confirm(`Eliminare "${itemLabel}"?`)) return
    try {
      await api.delete(`/configurazioni/${id}`)
      load()
      onChange?.()
    } catch (err) {
      alert('Errore: ' + (err.response?.data?.detail || err.message))
    }
  }

  const defaults = CHECKLIST_DEFAULTS[tipo]
  const isChecklist = tipo.startsWith('checklist_')
  const [importing, setImporting] = useState(false)

  async function importDefaults() {
    if (!defaults || importing) return
    if (!confirm(`Caricare le ${defaults.length} domande predefinite?`)) return
    setImporting(true)
    try {
      for (const item of defaults) {
        await api.post('/configurazioni/', { tipo, label: item.label, codice: item.codice, descrizione: '', icon: '', color: '', attivo: true, is_terminal: false })
      }
    } catch (err) {
      alert('Errore: ' + (err.response?.data?.detail || err.message))
    } finally {
      setImporting(false)
      load()
      onChange?.()
    }
  }

  async function handleToggle(id) {
    try {
      await api.patch(`/configurazioni/${id}/toggle`)
      load()
      onChange?.()
    } catch (err) { alert('Errore: ' + err.message) }
  }

  return (
    <div className="bg-white rounded-lg shadow-sm">
      <div className="p-4 border-b flex justify-between items-center gap-3">
        <div className="relative flex-1 max-w-md">
          <Search size={16} className="absolute left-3 top-2.5 text-gray-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={`Cerca in ${label.toLowerCase()}...`}
            className="w-full pl-9 pr-3 py-2 border rounded-lg text-sm"
          />
        </div>
        <button
          onClick={() => { setEditing(null); setShowForm(true) }}
          className="bg-primary text-white px-4 py-2 rounded-lg flex items-center gap-2 hover:bg-primary-light text-sm font-medium"
        >
          <Plus size={16} /> Aggiungi voce
        </button>
      </div>

      {loading ? (
        <div className="p-12 text-center text-gray-400">Caricamento...</div>
      ) : items.length === 0 ? (
        <div className="p-12 text-center">
          <p className="text-gray-500 mb-3">
            {search ? 'Nessun risultato' : 'Nessuna voce ancora configurata'}
          </p>
          {!search && defaults && (
            <button type="button" disabled={importing} onClick={importDefaults} className="mb-2 block mx-auto bg-primary text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-primary-light disabled:opacity-50">
              {importing ? 'Caricamento...' : 'Carica domande predefinite'}
            </button>
          )}
          {!search && (
            <button onClick={() => { setEditing(null); setShowForm(true) }} className="text-primary hover:underline">
              + Aggiungi la prima voce
            </button>
          )}
        </div>
      ) : (
        <table className="w-full text-sm">
          <thead className="bg-gray-50 border-b text-xs uppercase text-gray-500">
            <tr>
              <th className="px-3 py-2 text-left w-12"></th>
              {!isChecklist && <th className="px-3 py-2 text-left w-16">Icon</th>}
              <th className="px-3 py-2 text-left">{isChecklist ? 'Domanda' : 'Label'}</th>
              {!isChecklist && <th className="px-3 py-2 text-left w-32">Codice</th>}
              {!isChecklist && <th className="px-3 py-2 text-left">Descrizione</th>}
              <th className="px-3 py-2 text-left w-20">Stato</th>
              <th className="px-3 py-2 text-center w-32">Azioni</th>
            </tr>
          </thead>
          <tbody>
            {items.map(item => (
              <tr key={item._id} className={`border-b hover:bg-gray-50 ${!item.attivo ? 'opacity-50' : ''}`}>
                <td className="px-3 py-2 text-gray-300"><GripVertical size={16} /></td>
                {!isChecklist && <td className="px-3 py-2 text-2xl">{item.icon || '-'}</td>}
                <td className="px-3 py-2 font-medium">
                  <div className="flex items-center gap-2">
                    {item.color && (
                      <span className="w-3 h-3 rounded-full inline-block" style={{ backgroundColor: item.color }} />
                    )}
                    {item.label}
                  </div>
                </td>
                {!isChecklist && <td className="px-3 py-2 font-mono text-xs text-gray-500">{item.codice}</td>}
                {!isChecklist && <td className="px-3 py-2 text-xs text-gray-600 truncate max-w-md">{item.descrizione || '-'}</td>}
                <td className="px-3 py-2">
                  <button
                    onClick={() => handleToggle(item._id)}
                    className={`px-2 py-1 rounded-full text-xs ${
                      item.attivo ? 'bg-green-100 text-green-700' : 'bg-gray-200 text-gray-500'
                    }`}
                  >
                    {item.attivo ? 'Attivo' : 'Disattivo'}
                  </button>
                </td>
                <td className="px-3 py-2">
                  <div className="flex justify-center gap-1">
                    <button onClick={() => handleToggle(item._id)} className="p-1 hover:bg-gray-100 rounded">
                      {item.attivo ? <Eye size={14} /> : <EyeOff size={14} />}
                    </button>
                    <button onClick={() => { setEditing(item); setShowForm(true) }} className="p-1 hover:bg-yellow-100 rounded text-yellow-600">
                      <Edit2 size={14} />
                    </button>
                    <button onClick={() => handleDelete(item._id, item.label)} className="p-1 hover:bg-red-100 rounded text-red-600">
                      <Trash2 size={14} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {showForm && (
        <ConfigForm
          tipo={tipo}
          label={label}
          item={editing}
          onClose={() => { setShowForm(false); setEditing(null) }}
          onSaved={() => { setShowForm(false); setEditing(null); load(); onChange?.() }}
        />
      )}
    </div>
  )
}

function ConfigForm({ tipo, label, item, onClose, onSaved }) {
  const isChecklist = tipo.startsWith('checklist_')
  const [form, setForm] = useState({
    label: item?.label || '',
    codice: item?.codice || '',
    descrizione: item?.descrizione || '',
    icon: item?.icon || '',
    color: item?.color || '',
    attivo: item?.attivo !== false,
    is_terminal: item?.is_terminal === true,
  })
  const [saving, setSaving] = useState(false)

  async function handleSubmit(e) {
    e.preventDefault()
    if (!form.label.trim()) return alert('Label obbligatoria')
    setSaving(true)
    try {
      const payload = { ...form, tipo, codice: form.codice.trim() || null }
      if (item?._id) {
        await api.put(`/configurazioni/${item._id}`, payload)
      } else {
        await api.post('/configurazioni/', payload)
      }
      onSaved()
    } catch (err) {
      alert('Errore: ' + (err.response?.data?.detail || err.message))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-md max-h-[90vh] overflow-y-auto">
        <div className="bg-primary text-white px-5 py-3 flex justify-between items-center">
          <h2 className="font-semibold">{item ? 'Modifica' : 'Nuova voce'} - {label}</h2>
          <button onClick={onClose}><X size={20} /></button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-3">
          <div>
            <label className="block text-sm font-medium mb-1">{isChecklist ? 'Domanda' : 'Label'} <span className="text-red-500">*</span></label>
            {tipo.startsWith('checklist_') ? (
              <textarea required autoFocus rows={3} value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })} className="w-full border rounded-lg px-3 py-2 text-sm" />
            ) : (
              <input required autoFocus value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
            )}
          </div>
          {!isChecklist && (
          <>
          <div>
            <label className="block text-sm font-medium mb-1">Codice</label>
            <input value={form.codice} onChange={(e) => setForm({ ...form, codice: e.target.value.toUpperCase() })} className="w-full border rounded-lg px-3 py-2 font-mono" />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Descrizione</label>
            <textarea value={form.descrizione} onChange={(e) => setForm({ ...form, descrizione: e.target.value })} rows={2} className="w-full border rounded-lg px-3 py-2 text-sm" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium mb-1">Icon (emoji)</label>
              <input value={form.icon} onChange={(e) => setForm({ ...form, icon: e.target.value })} className="w-full border rounded-lg px-3 py-2 text-2xl text-center" maxLength={4} />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Colore</label>
              <div className="flex gap-1">
                <input type="color" value={form.color || '#3b82f6'} onChange={(e) => setForm({ ...form, color: e.target.value })} className="w-12 h-10 border rounded cursor-pointer" />
                <input value={form.color} onChange={(e) => setForm({ ...form, color: e.target.value })} className="flex-1 border rounded-lg px-2 py-2 text-sm font-mono" />
              </div>
            </div>
          </div>
          </>
          )}
          <label className="flex items-center gap-2 p-2 bg-blue-50 rounded-lg cursor-pointer">
            <input type="checkbox" checked={form.attivo} onChange={(e) => setForm({ ...form, attivo: e.target.checked })} className="w-4 h-4" />
            <span className="text-sm">Attivo</span>
          </label>

          {tipo === 'stato_ap' && (
            <label className="flex items-start gap-2 p-3 bg-orange-50 border border-orange-200 rounded-lg cursor-pointer">
              <input
                type="checkbox"
                checked={form.is_terminal}
                onChange={(e) => setForm({ ...form, is_terminal: e.target.checked })}
                className="w-4 h-4 mt-0.5"
              />
              <div className="flex-1">
                <div className="text-sm font-medium text-orange-900">Stato terminale</div>
                <div className="text-xs text-orange-700 mt-0.5">
                  Quando un Action Plan raggiunge questo stato diventa read-only.
                  Sarà comunque possibile riaprirlo per tornare modificabile.
                </div>
              </div>
            </label>
          )}

          <div className="flex justify-end gap-2 pt-3 border-t">
            <button type="button" onClick={onClose} className="px-4 py-2 border rounded-lg">Annulla</button>
            <button type="submit" disabled={saving} className="px-6 py-2 bg-primary text-white rounded-lg hover:bg-primary-light disabled:opacity-50 flex items-center gap-2">
              <Save size={16} />
              {saving ? 'Salvataggio...' : (item ? 'Salva' : 'Crea')}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

// ──────────────────────────────────────────────────────────
// PILLARS MANAGER
// ──────────────────────────────────────────────────────────
function PillarsManager({ onChange }) {
  const [pillars, setPillars] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing] = useState(null)

  useEffect(() => { load() }, [search])

  async function load() {
    setLoading(true)
    try {
      const params = new URLSearchParams()
      if (search) params.append('search', search)
      const res = await api.get(`/pillars/?${params.toString()}`)
      setPillars(res.data)
    } catch (err) { console.error(err) }
    finally { setLoading(false) }
  }

  async function handleDelete(pillar) {
    if (!confirm(`Eliminare il Pillar "${pillar.sigla} - ${pillar.label}"?\nI Kaizen collegati perderanno il riferimento.`)) return
    try {
      const res = await api.delete(`/pillars/${pillar._id}`)
      alert(`Pillar eliminato. ${res.data?.kaizens_scollegati || 0} Kaizen scollegati.`)
      load()
      onChange?.()
    } catch (err) {
      alert('Errore: ' + (err.response?.data?.detail || err.message))
    }
  }

  async function handleToggleActive(pillar) {
    try {
      await api.put(`/pillars/${pillar._id}`, { attivo: !pillar.attivo })
      load()
      onChange?.()
    } catch (err) { alert('Errore: ' + err.message) }
  }

  return (
    <div className="bg-white rounded-lg shadow-sm">
      <div className="p-4 border-b flex justify-between items-center gap-3">
        <div className="relative flex-1 max-w-md">
          <Search size={16} className="absolute left-3 top-2.5 text-gray-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cerca pillar per sigla, nome o descrizione..."
            className="w-full pl-9 pr-3 py-2 border rounded-lg text-sm"
          />
        </div>
        <button
          onClick={() => { setEditing(null); setShowForm(true) }}
          className="bg-primary text-white px-4 py-2 rounded-lg flex items-center gap-2 hover:bg-primary-light text-sm font-medium"
        >
          <Plus size={16} /> Aggiungi Pillar
        </button>
      </div>

      {loading ? (
        <div className="p-12 text-center text-gray-400">Caricamento...</div>
      ) : pillars.length === 0 ? (
        <div className="p-12 text-center">
          <p className="text-gray-500 mb-3">
            {search ? 'Nessun pillar trovato' : 'Nessun pillar configurato'}
          </p>
          {!search && (
            <button onClick={() => { setEditing(null); setShowForm(true) }} className="text-primary hover:underline">
              + Aggiungi il primo Pillar
            </button>
          )}
        </div>
      ) : (
        <table className="w-full text-sm">
          <thead className="bg-gray-50 border-b text-xs uppercase text-gray-500">
            <tr>
              <th className="px-3 py-2 text-left w-16">Icon</th>
              <th className="px-3 py-2 text-left w-24">Sigla</th>
              <th className="px-3 py-2 text-left">Nome</th>
              <th className="px-3 py-2 text-left w-40">Leader</th>
              <th className="px-3 py-2 text-left w-24">Anno</th>
              <th className="px-3 py-2 text-left w-20">Stato</th>
              <th className="px-3 py-2 text-center w-32">Azioni</th>
            </tr>
          </thead>
          <tbody>
            {pillars.map(p => (
              <tr key={p._id} className={`border-b hover:bg-gray-50 ${!p.attivo ? 'opacity-50' : ''}`}>
                <td className="px-3 py-2">
                  <PillarIcon pillar={p} size={40} />
                </td>
                <td className="px-3 py-2 font-mono font-bold text-primary">
                  {p.color && (
                    <span className="inline-block w-2 h-2 rounded-full mr-1" style={{ backgroundColor: p.color }} />
                  )}
                  {p.sigla}
                </td>
                <td className="px-3 py-2">
                  <div className="font-medium">{p.label}</div>
                  {p.descrizione && (
                    <div className="text-xs text-gray-500 truncate max-w-md">{p.descrizione}</div>
                  )}
                </td>
                <td className="px-3 py-2 text-xs">{p.leader || '-'}</td>
                <td className="px-3 py-2 text-xs">{p.anno || '-'}</td>
                <td className="px-3 py-2">
                  <button
                    onClick={() => handleToggleActive(p)}
                    className={`px-2 py-1 rounded-full text-xs ${
                      p.attivo ? 'bg-green-100 text-green-700' : 'bg-gray-200 text-gray-500'
                    }`}
                  >
                    {p.attivo ? 'Attivo' : 'Disattivo'}
                  </button>
                </td>
                <td className="px-3 py-2">
                  <div className="flex justify-center gap-1">
                    <button onClick={() => handleToggleActive(p)} className="p-1 hover:bg-gray-100 rounded">
                      {p.attivo ? <Eye size={14} /> : <EyeOff size={14} />}
                    </button>
                    <button onClick={() => { setEditing(p); setShowForm(true) }} className="p-1 hover:bg-yellow-100 rounded text-yellow-600">
                      <Edit2 size={14} />
                    </button>
                    <button onClick={() => handleDelete(p)} className="p-1 hover:bg-red-100 rounded text-red-600">
                      <Trash2 size={14} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {showForm && (
        <PillarForm
          pillar={editing}
          onClose={() => { setShowForm(false); setEditing(null) }}
          onSaved={() => { setShowForm(false); setEditing(null); load(); onChange?.() }}
        />
      )}
    </div>
  )
}

function PillarIcon({ pillar, size = 40 }) {
  if (pillar.icon_image) {
    return React.createElement('img', {
      src: pillar.icon_image,
      alt: pillar.sigla,
      style: { width: size, height: size, backgroundColor: pillar.color || '#6366f1' },
      className: 'rounded-lg object-contain border',
    })
  }
  return (
    <div
      style={{
        width: size,
        height: size,
        backgroundColor: pillar.color || '#6366f1',
        fontSize: size * 0.5,
      }}
      className="rounded-lg flex items-center justify-center text-white font-bold"
    >
      {pillar.icon || pillar.sigla?.charAt(0) || 'P'}
    </div>
  )
}

// ──────────────────────────────────────────────────────────
// PILLAR FORM (con UserPicker per Leader e Members)
// ──────────────────────────────────────────────────────────
function PillarForm({ pillar, onClose, onSaved }) {
  const [form, setForm] = useState({
    kpi_management_enabled: pillar ? pillar.kpi_management_enabled !== false : false,
    mp_info_enabled: pillar?.mp_info_enabled === true,
    sigla: pillar?.sigla || '',
    label: pillar?.label || '',
    descrizione: pillar?.descrizione || '',
    icon: pillar?.icon || '',
    icon_image: pillar?.icon_image || '',
    color: pillar?.color || '#6366f1',
    leader: pillar?.leader || '',
    leader_id: pillar?.leader_id || null,
    leader_email: pillar?.leader_email || '',
    members: pillar?.members || [],
    members_ids: pillar?.members_ids || [],
    members_data: [],
    anno: pillar?.anno || new Date().getFullYear(),
    note: pillar?.note || '',
  })
  const [saving, setSaving] = useState(false)

  // Inizializza members_data dai vecchi dati se presenti
  useEffect(() => {
    if (pillar?.members && pillar.members.length > 0) {
      const data = pillar.members.map((name, idx) => ({
        id: pillar.members_ids?.[idx] || `legacy-${idx}`,
        name: name,
      }))
      setForm(f => ({ ...f, members_data: data }))
    }
  }, [pillar])

  function handleImageUpload(e) {
    const file = e.target.files?.[0]
    if (!file) return
    if (!file.type.startsWith('image/')) {
      alert('Seleziona un file immagine valido (PNG, JPG, SVG, ecc.)')
      return
    }
    if (file.size > 500 * 1024) {
      alert(`File troppo grande (${(file.size / 1024).toFixed(0)} KB). Massimo 500 KB.`)
      return
    }
    const reader = new FileReader()
    reader.onload = (event) => {
      setForm({ ...form, icon_image: event.target.result })
    }
    reader.readAsDataURL(file)
  }

  function removeImage() {
    setForm({ ...form, icon_image: '' })
  }

  async function handleSubmit(e) {
    e.preventDefault()
    if (!form.sigla.trim()) return alert('Sigla obbligatoria')
    if (!form.label.trim()) return alert('Nome obbligatorio')
    setSaving(true)
    try {
      const { members_data, ...formClean } = form
      const payload = {
        ...formClean,
        sigla: form.sigla.trim().toUpperCase(),
        members: Array.isArray(form.members) ? form.members : [],
        anno: parseInt(form.anno) || new Date().getFullYear(),
      }
      if (pillar?._id) {
        await api.put(`/pillars/${pillar._id}`, payload)
      } else {
        await api.post('/pillars/', payload)
      }
      onSaved()
    } catch (err) {
      alert('Errore: ' + (err.response?.data?.detail || err.message))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-lg max-h-[95vh] overflow-y-auto">
        <div className="bg-indigo-600 text-white px-5 py-3 flex justify-between items-center sticky top-0 z-10">
          <h2 className="font-semibold">{pillar ? `Modifica Pillar ${pillar.sigla}` : 'Nuovo Pillar'}</h2>
          <button onClick={onClose}><X size={20} /></button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium mb-1">
                Sigla <span className="text-red-500">*</span>
              </label>
              <input
                required
                autoFocus
                maxLength={6}
                value={form.sigla}
                onChange={(e) => setForm({ ...form, sigla: e.target.value.toUpperCase() })}
                className="w-full border rounded-lg px-3 py-2 font-mono font-bold text-lg uppercase"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Anno di riferimento</label>
              <input
                type="number"
                value={form.anno}
                onChange={(e) => setForm({ ...form, anno: e.target.value })}
                className="w-full border rounded-lg px-3 py-2"
                min="2020"
                max="2050"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">
              Nome completo <span className="text-red-500">*</span>
            </label>
            <input
              required
              value={form.label}
              onChange={(e) => setForm({ ...form, label: e.target.value })}
              className="w-full border rounded-lg px-3 py-2"
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">Descrizione</label>
            <textarea
              value={form.descrizione}
              onChange={(e) => setForm({ ...form, descrizione: e.target.value })}
              rows={2}
              className="w-full border rounded-lg px-3 py-2 text-sm"
            />
          </div>

          {/* ICONA + COLORE */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium mb-1">Icona</label>
              <div className="flex gap-2 items-start">
                <div
                  className="w-16 h-16 rounded-xl flex items-center justify-center text-2xl flex-shrink-0 shadow-sm overflow-hidden border-2 text-white font-bold"
                  style={{
                    backgroundColor: form.color || '#6366f1',
                    borderColor: form.color || '#6366f1',
                  }}
                >
                  <PillarPreview form={form} />
                </div>
                <div className="flex-1 space-y-1">
                  <label className="block cursor-pointer">
                    <span className="text-xs bg-blue-50 text-blue-700 hover:bg-blue-100 px-2 py-1 rounded inline-flex items-center gap-1">
                      <Upload size={12} /> Carica immagine
                    </span>
                    <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
                  </label>
                  {form.icon_image && (
                    <button
                      type="button"
                      onClick={removeImage}
                      className="text-xs text-red-600 hover:bg-red-50 px-2 py-1 rounded block"
                    >
                      Rimuovi immagine
                    </button>
                  )}
                  {!form.icon_image && (
                    <input
                      value={form.icon}
                      onChange={(e) => setForm({ ...form, icon: e.target.value })}
                      className="w-full border rounded px-2 py-1 text-lg text-center"
                      placeholder="Emoji"
                      maxLength={4}
                    />
                  )}
                </div>
              </div>
              <div className="text-[10px] text-gray-400 mt-1">
                Max 500 KB, consigliato 200x200 px PNG/SVG
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Colore</label>
              <div className="flex gap-1">
                <input
                  type="color"
                  value={form.color || '#6366f1'}
                  onChange={(e) => setForm({ ...form, color: e.target.value })}
                  className="w-12 h-10 border rounded cursor-pointer"
                />
                <input
                  value={form.color}
                  onChange={(e) => setForm({ ...form, color: e.target.value })}
                  className="flex-1 border rounded-lg px-2 py-2 text-sm font-mono"
                />
              </div>
            </div>
          </div>

          {/* LEADER con UserPicker */}
          <div>
            <label className="block text-sm font-medium mb-1">Leader (Pillar Manager)</label>
            <UserPicker
              value={form.leader_id ? { id: form.leader_id, name: form.leader } : null}
              onChange={(selected) => {
                if (selected) {
                  setForm({ ...form, leader_id: selected.id, leader: selected.name })
                } else {
                  setForm({ ...form, leader_id: null, leader: '' })
                }
              }}
              mode="single"
              roles={['office', 'manager', 'admin']}
              placeholder="Cerca leader (office/manager/admin)..."
            />
          </div>

          {/* MEMBERS con UserPicker multi */}
          <div>
            <label className="block text-sm font-medium mb-1">
              Membri del Team
              <span className="text-xs text-gray-500 font-normal ml-1">({form.members_data.length})</span>
            </label>
            <UserPicker
              value={form.members_data}
              onChange={(selected) => {
                setForm({
                  ...form,
                  members_data: selected,
                  members: selected.map(s => s.name),
                  members_ids: selected.map(s => s.id),
                })
              }}
              mode="multi"
              placeholder="Aggiungi membri al team..."
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">Note</label>
            <textarea
              value={form.note}
              onChange={(e) => setForm({ ...form, note: e.target.value })}
              rows={2}
              className="w-full border rounded-lg px-3 py-2 text-sm"
            />
          </div>

          <h3 className="font-semibold text-sm pt-3 border-t">Funzioni dedicate del pilastro</h3>
          <p className="text-xs text-gray-500">Anagrafica con team, calendario e masterplan, Kaizen, Action Plan, Skill Matrix e Maturity Grid sono comuni. Disabilitare una funzione nasconde la scheda senza cancellare i dati.</p>
          <label className="flex items-start gap-2 rounded-lg border p-3 text-sm">
            <input type="checkbox" checked={form.kpi_management_enabled} onChange={event => setForm({ ...form, kpi_management_enabled: event.target.checked })} />
            <span><strong>5 Step KPI Management</strong><span className="block text-xs text-gray-500">Abilita il percorso di analisi e gestione KPI per questo pilastro. Le analisi già salvate restano conservate.</span></span>
          </label>
          <label className="flex items-start gap-2 rounded-lg border p-3 text-sm">
            <input type="checkbox" checked={form.mp_info_enabled} onChange={event => setForm({ ...form, mp_info_enabled: event.target.checked })} />
            <span><strong>Abilita MP Info</strong><span className="block text-xs text-gray-500">Riceve gli apprendimenti dai Major Kaizen. La valutazione spetta a leader, membri e amministratori.</span></span>
          </label>
          <div className="flex justify-end gap-2 pt-3 border-t">
            <button type="button" onClick={onClose} className="px-4 py-2 border rounded-lg">
              Annulla
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-6 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:opacity-50 flex items-center gap-2"
            >
              <Save size={16} />
              {saving ? 'Salvataggio...' : (pillar ? 'Salva' : 'Crea Pillar')}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

function PillarPreview({ form }) {
  if (form.icon_image) {
    return React.createElement('img', {
      src: form.icon_image,
      alt: 'Preview',
      className: 'w-full h-full object-contain',
    })
  }
  return <span>{form.icon || form.sigla?.charAt(0) || '?'}</span>
}
