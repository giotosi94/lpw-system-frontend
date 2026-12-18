import { useState, useEffect, useMemo, Fragment } from 'react'
import { Plus, Trash2, Users, Calendar, Copy, Settings as SettingsIcon, X, Upload } from 'lucide-react'
import api from '../../services/api'
import { useAuth } from '../../context/AuthContext'
import UserPicker from '../UserPicker'
import SkillRadarChart from './SkillRadarChart'
import SkillMatrixImport from './SkillMatrixImport'

const CATEGORIE = [
  { id: 'lpw_concetti_base', label: 'LPW - Concetti base', color: '#1F3864' },
  { id: 'step_pilastro', label: 'Step Pilastro', color: '#00B050' },
  { id: 'lpw_team_management', label: 'LPW - Team Management', color: '#7030A0' },
  { id: 'lpw_strumenti', label: 'LPW - Strumenti e metodologie dei Pilastri', color: '#ED7D31' },
  { id: 'lpw_metodologie_generali', label: 'LPW - Metodologie generali', color: '#4472C4' },
  { id: 'metodologie_supplementari', label: 'Metodologie supplementari specifiche di pilastro', color: '#A5A5A5' },
]

const LIVELLI = [
  { v: 1, label: 'Non conoscere la teoria', color: '#fee2e2', text: '#991b1b' },
  { v: 2, label: 'Conoscere la teoria (DOCEBO)', color: '#fef3c7', text: '#92400e' },
  { v: 3, label: 'STD', color: '#dbeafe', text: '#1e40af' },
  { v: 4, label: 'NON STD', color: '#d1fae5', text: '#065f46' },
  { v: 5, label: 'Saper insegnare', color: '#a7f3d0', text: '#064e3b' },
]

function accumulate(cell, acc) {
  if (!cell) return acc
  const s = Number(cell.starting)
  const c = Number(cell.current)
  const t = Number(cell.target)
  if (!isNaN(s) && s > 0) { acc.sSum += s; acc.sCount++ }
  if (!isNaN(c) && c > 0) { acc.cSum += c; acc.cCount++ }
  if (!isNaN(t) && t > 0) { acc.tSum += t; acc.tCount++ }
  return acc
}

export default function SkillMatrixTab({ pillar, color }) {
  const auth = useAuth() || {}
  const isAdmin = Boolean(auth.isAdmin) || (auth.user && auth.user.role) === 'admin'
  const [availableYears, setAvailableYears] = useState([])
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear())
  const [matrix, setMatrix] = useState(null)
  const [competenze, setCompetenze] = useState([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [showConfigCompetenze, setShowConfigCompetenze] = useState(false)
  const [selectedMemberId, setSelectedMemberId] = useState(null)
  const [showAddMember, setShowAddMember] = useState(false)
  const [editMode, setEditMode] = useState(false)
  const [showImport, setShowImport] = useState(false)
  const [notice, setNotice] = useState('')
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    loadYears()
    loadCompetenze()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pillar._id])

  useEffect(() => {
    if (selectedYear) loadMatrix()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedYear, pillar._id])

  async function loadYears() {
    try {
      const res = await api.get(`/pillars/${pillar._id}/skill-matrix`)
      setAvailableYears(res.data || [])
    } catch (err) { console.error(err) }
  }

  async function loadCompetenze() {
    try {
      const res = await api.get(`/pillars/${pillar._id}/skill-competenze`)
      setCompetenze(res.data || [])
    } catch (err) { console.error(err) }
  }

  async function loadMatrix() {
    setLoading(true)
    try {
      const res = await api.get(`/pillars/${pillar._id}/skill-matrix/${selectedYear}`)
      setMatrix(res.data)
    } catch (err) { console.error(err) }
    finally { setLoading(false) }
  }

  async function saveMatrix(updates) {
    setSaving(true)
    try {
      const res = await api.put(`/pillars/${pillar._id}/skill-matrix/${selectedYear}`, updates)
      setMatrix(res.data)
      loadYears()
    } catch (err) {
      alert('Errore salvataggio: ' + (err.response?.data?.detail || err.message))
    } finally { setSaving(false) }
  }

  async function duplicateFromPrevious(fromYear) {
    try {
      await api.post(`/pillars/${pillar._id}/skill-matrix/${selectedYear}/duplicate-from/${fromYear}`)
      loadMatrix()
      loadYears()
    } catch (err) {
      alert('Errore: ' + (err.response?.data?.detail || err.message))
    }
  }

  async function createNewYear() {
    const newYear = prompt('Anno per nuova skill matrix:', new Date().getFullYear())
    if (!newYear) return
    const y = parseInt(newYear)
    if (isNaN(y) || y < 2020 || y > 2050) {
      alert('Anno non valido')
      return
    }
    setSelectedYear(y)
  }

  async function deleteYear() {
    if (!editMode || !isAdmin || !matrix || deleting) return
    const anno = selectedYear
    const membri = (matrix.members || []).length
    const celle = Object.keys(matrix.valori || {}).length
    const conferma = `Eliminare la skill matrix ${anno} di ${pillar.sigla}?\n\nVengono cancellati ${membri} ${membri === 1 ? 'membro' : 'membri'} e ${celle} ${celle === 1 ? 'cella' : 'celle'} di valori. Le competenze del pillar e gli altri anni non vengono toccati.\n\nL'operazione non si può annullare.`
    if (!confirm(conferma)) return
    if (window._skillMatrixSaveTimer) clearTimeout(window._skillMatrixSaveTimer)
    setDeleting(true)
    try {
      await api.delete(`/pillars/${pillar._id}/skill-matrix/${anno}`)
      const res = await api.get(`/pillars/${pillar._id}/skill-matrix`)
      const rimasti = res.data || []
      setAvailableYears(rimasti)
      if (rimasti.length > 0) {
        setNotice(`Skill matrix ${anno} eliminata. Ora vedi il ${rimasti[0].anno}.`)
        setSelectedYear(rimasti[0].anno)
      } else {
        setNotice(`Skill matrix ${anno} eliminata. Non ci sono altri anni: l'anno resta vuoto.`)
        loadMatrix()
      }
    } catch (err) {
      alert('Errore: ' + (err.response?.data?.detail || err.message))
    } finally {
      setDeleting(false)
    }
  }

  function handleImportDone(esito) {
    setShowImport(false)
    setNotice(esito.messaggio)
    if (esito.pillarId !== pillar._id) return
    loadYears()
    loadCompetenze()
    if (esito.anno !== selectedYear) setSelectedYear(esito.anno)
    else loadMatrix()
  }

  function updateCella(memberId, competenzaId, field, value) {
    if (!editMode) return
    const key = `${memberId}_${competenzaId}`
    const currentVal = matrix.valori?.[key] || {}
    const newCell = { ...currentVal }
    newCell[field] = value === '' ? null : parseInt(value)
    const newValori = { ...(matrix.valori || {}) }
    newValori[key] = newCell
    setMatrix({ ...matrix, valori: newValori })
    if (window._skillMatrixSaveTimer) clearTimeout(window._skillMatrixSaveTimer)
    window._skillMatrixSaveTimer = setTimeout(() => {
      saveMatrix({ valori: newValori })
    }, 500)
  }

  function addMember(selected) {
    if (!selected || !editMode) return
    const currentMembers = matrix?.members || []
    if (currentMembers.find(m => m.user_id === selected.id)) {
      alert('Utente già presente')
      return
    }
    const newMembers = [...currentMembers, { user_id: selected.id, user_name: selected.name }]
    saveMatrix({ members: newMembers })
    setShowAddMember(false)
  }

  function removeMember(userId) {
    if (!editMode) return
    if (!confirm('Rimuovere questo utente dalla matrice?')) return
    const newMembers = (matrix?.members || []).filter(m => m.user_id !== userId)
    const newValori = { ...(matrix?.valori || {}) }
    Object.keys(newValori).forEach(k => {
      if (k.startsWith(`${userId}_`)) delete newValori[k]
    })
    saveMatrix({ members: newMembers, valori: newValori })
  }

  const radarDataForMember = useMemo(() => {
    if (!matrix || !selectedMemberId) return []
    return CATEGORIE.map(cat => {
      const catCompetenze = competenze.filter(c => c.categoria_id === cat.id)
      const acc = { sSum: 0, cSum: 0, tSum: 0, sCount: 0, cCount: 0, tCount: 0 }
      catCompetenze.forEach(comp => {
        const key = `${selectedMemberId}_${comp._id}`
        accumulate(matrix.valori?.[key], acc)
      })
      return {
        categoria: cat.label,
        starting: acc.sCount > 0 ? acc.sSum / acc.sCount : 0,
        current: acc.cCount > 0 ? acc.cSum / acc.cCount : 0,
        target: acc.tCount > 0 ? acc.tSum / acc.tCount : 0,
      }
    })
  }, [matrix, selectedMemberId, competenze])

  const radarDataForPillar = useMemo(() => {
    if (!matrix || !matrix.members || matrix.members.length === 0) return []
    return CATEGORIE.map(cat => {
      const catCompetenze = competenze.filter(c => c.categoria_id === cat.id)
      const acc = { sSum: 0, cSum: 0, tSum: 0, sCount: 0, cCount: 0, tCount: 0 }
      matrix.members.forEach(m => {
        catCompetenze.forEach(comp => {
          const key = `${m.user_id}_${comp._id}`
          accumulate(matrix.valori?.[key], acc)
        })
      })
      return {
        categoria: cat.label,
        starting: acc.sCount > 0 ? acc.sSum / acc.sCount : 0,
        current: acc.cCount > 0 ? acc.cSum / acc.cCount : 0,
        target: acc.tCount > 0 ? acc.tSum / acc.tCount : 0,
      }
    })
  }, [matrix, competenze])

  if (loading || !matrix) {
    return <div className="lpw-card p-12 text-center text-gray-400">Caricamento skill matrix...</div>
  }

  const members = matrix.members || []
  const competenzePerCategoria = {}
  CATEGORIE.forEach(cat => {
    competenzePerCategoria[cat.id] = {
      categoria: cat,
      items: competenze.filter(c => c.categoria_id === cat.id),
    }
  })

  return (
    <div className="space-y-4">
      <div className="lpw-card p-4">
        <div className="flex flex-wrap items-center gap-3 justify-between">
          <div className="flex items-center gap-3">
            <Calendar size={20} className="text-gray-600" />
            <label className="text-sm font-medium">Anno:</label>
            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(parseInt(e.target.value))}
              className="border rounded-lg px-3 py-1.5 text-sm font-bold"
            >
              {availableYears.map(y => (
                <option key={y.anno} value={y.anno}>{y.anno}</option>
              ))}
              {!availableYears.find(y => y.anno === selectedYear) && (
                <option value={selectedYear}>{selectedYear} (nuovo)</option>
              )}
            </select>
            {editMode && (
              <button
                onClick={createNewYear}
                className="text-xs px-3 py-1.5 border-2 rounded-lg hover:bg-gray-50"
                style={{ borderColor: color, color }}
              >
                <Plus size={12} className="inline mr-1" /> Nuovo anno
              </button>
            )}
            {editMode && availableYears.length > 1 && (
              <button
                onClick={() => {
                  const prev = availableYears.find(y => y.anno < selectedYear)
                  if (prev && confirm(`Duplicare dati dall'anno ${prev.anno}? Il Current diventerà il nuovo Starting.`)) {
                    duplicateFromPrevious(prev.anno)
                  }
                }}
                className="text-xs px-3 py-1.5 border rounded-lg hover:bg-gray-50"
              >
                <Copy size={12} className="inline mr-1" /> Duplica anno precedente
              </button>
            )}
            {editMode && isAdmin && (
              <button
                type="button"
                onClick={deleteYear}
                disabled={saving || deleting}
                className="text-xs px-3 py-1.5 border border-red-300 text-red-700 rounded-lg hover:bg-red-50 disabled:opacity-50"
              >
                <Trash2 size={12} className="inline mr-1" /> {deleting ? 'Elimino...' : 'Elimina anno'}
              </button>
            )}
          </div>
          <div className="flex items-center gap-2 text-xs text-gray-500" aria-live="polite">
            {saving && <span>Salvataggio...</span>}
          </div>
          <div className="flex items-center gap-2">
            {editMode && (
              <button
                onClick={() => setShowImport(true)}
                className="px-3 py-1.5 rounded-lg text-sm border-2 flex items-center gap-2 hover:bg-gray-50"
                style={{ borderColor: color, color }}
              >
                <Upload size={14} /> Importa da Excel
              </button>
            )}
            {editMode && (
              <button
                onClick={() => setShowConfigCompetenze(true)}
                className="px-3 py-1.5 rounded-lg text-sm text-white flex items-center gap-2 hover:opacity-90"
                style={{ backgroundColor: color }}
              >
                <SettingsIcon size={14} /> Configura Competenze
              </button>
            )}
            {editMode ? (
              <button type="button" onClick={() => setEditMode(false)} disabled={saving} className="px-4 py-1.5 border border-warm-border rounded-lg text-sm font-medium bg-white hover:bg-gray-50 disabled:opacity-50">
                Fine modifica
              </button>
            ) : (
              <button type="button" onClick={() => setEditMode(true)} className="px-4 py-1.5 rounded-lg text-sm font-medium text-white bg-primary hover:bg-primary-light">
                Modifica
              </button>
            )}
          </div>
        </div>
      </div>

      {notice && (
        <div role="status" className="flex items-start justify-between gap-3 bg-green-50 border-l-4 border-green-500 rounded-r-lg p-3 text-sm text-green-800">
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice('')} aria-label="Chiudi il messaggio" className="shrink-0 hover:bg-green-100 p-0.5 rounded">
            <X size={14} />
          </button>
        </div>
      )}

      {competenze.length === 0 && (
        <div className="bg-yellow-50 border-l-4 border-yellow-400 rounded-r-lg p-4 text-sm text-yellow-800">
          <strong>Nessuna competenza configurata.</strong>{editMode && ' Clicca "Configura Competenze".'}
        </div>
      )}

      {matrix.starting_locked && matrix.inherited_from && (
        <div className="bg-blue-50 border-l-4 border-blue-400 rounded-r-lg p-3 text-sm text-blue-800">
          <strong>Starting ereditato dall anno {matrix.inherited_from}.</strong> La colonna <span className="font-mono">S</span> non è modificabile: corrisponde al Current di fine {matrix.inherited_from}.
        </div>
      )}

      {members.length === 0 && competenze.length > 0 && (
        <div className="bg-yellow-50 border-l-4 border-yellow-400 rounded-r-lg p-4 text-sm text-yellow-800">
          <strong>Nessun membro nella matrice.</strong>
            {editMode && (
              <>
                {' '}
                <button
                  onClick={() => setShowAddMember(true)}
                  className="underline font-medium hover:text-yellow-900"
                >
                  Aggiungi il primo membro
                </button>
              </>
            )}
        </div>
      )}

      {competenze.length > 0 && members.length > 0 && (
        <div className="lpw-card overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr>
                <th className="sticky left-0 bg-white z-10 border-b border-r p-2 text-left font-bold min-w-[200px]">
                  Membri
                </th>
                {CATEGORIE.map(cat => {
                  const items = competenzePerCategoria[cat.id].items
                  if (items.length === 0) return null
                  return (
                    <th
                      key={cat.id}
                      colSpan={items.length * 3}
                      className="border-b p-2 text-center font-bold text-white text-[11px]"
                      style={{ backgroundColor: cat.color }}
                    >
                      {cat.label}
                    </th>
                  )
                })}
              </tr>
              <tr>
                <th className="sticky left-0 bg-gray-50 z-10 border-b border-r p-2"></th>
                {CATEGORIE.map(cat => (
                  competenzePerCategoria[cat.id].items.map(comp => (
                    <th
                      key={comp._id}
                      colSpan={3}
                      className="border-b border-r p-2 text-[10px] font-medium text-gray-700 bg-gray-50 text-center align-middle"
                      style={{ minWidth: 110, maxWidth: 160, whiteSpace: 'normal', lineHeight: 1.2 }}
                      title={comp.label}
                    >
                      <div>{comp.label}</div>
                    </th>
                  ))
                ))}
              </tr>
              <tr className="bg-gray-100 text-[9px] font-bold text-gray-600 uppercase">
                <th className="sticky left-0 bg-gray-100 z-10 border-b border-r p-1 text-left">Nome</th>
                {CATEGORIE.map(cat => (
                  competenzePerCategoria[cat.id].items.map(comp => (
                    <Fragment key={`${comp._id}_head_sct`}>
                      <th className="border-b p-1 text-center bg-red-50 text-red-700">S</th>
                      <th className="border-b p-1 text-center bg-amber-50 text-amber-700">C</th>
                      <th className="border-b border-r p-1 text-center bg-emerald-50 text-emerald-700">T</th>
                    </Fragment>
                  ))
                ))}
              </tr>
            </thead>
            <tbody>
              {members.map(m => (
                <tr key={m.user_id}>
                  <td className="sticky left-0 bg-white z-10 border-b border-r p-2 font-medium text-sm">
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => setSelectedMemberId(selectedMemberId === m.user_id ? null : m.user_id)}
                        className={`flex-1 text-left hover:underline ${selectedMemberId === m.user_id ? 'font-bold' : ''}`}
                        style={selectedMemberId === m.user_id ? { color } : {}}
                      >
                        {m.user_name}
                      </button>
                      {editMode && (
                          <button
                            onClick={() => removeMember(m.user_id)}
                            aria-label={`Rimuovi ${m.user_name}`}
                            className="text-red-500 hover:bg-red-50 p-1 rounded"
                          >
                            <Trash2 size={12} />
                          </button>
                        )}
                    </div>
                  </td>
                  {CATEGORIE.map(cat => (
                    competenzePerCategoria[cat.id].items.map(comp => {
                      const key = `${m.user_id}_${comp._id}`
                      const cell = matrix.valori?.[key] || {}
                      return (
                        <Fragment key={key}>
                          <LevelCell value={cell.starting} onChange={(v) => updateCella(m.user_id, comp._id, 'starting', v)} bg="bg-red-50" disabled={matrix.starting_locked} readOnly={!editMode} />
                          <LevelCell value={cell.current} onChange={(v) => updateCella(m.user_id, comp._id, 'current', v)} bg="bg-amber-50" readOnly={!editMode} />
                          <LevelCell value={cell.target} onChange={(v) => updateCella(m.user_id, comp._id, 'target', v)} bg="bg-emerald-50" borderR readOnly={!editMode} />
                        </Fragment>
                      )
                    })
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          {editMode && (
              <div className="p-3 border-t bg-gray-50">
                <button
                  onClick={() => setShowAddMember(true)}
                  className="text-xs px-3 py-1.5 border-2 border-dashed rounded-lg hover:bg-white"
                  style={{ borderColor: color, color }}
                >
                  <Plus size={12} className="inline mr-1" /> Aggiungi membro
                </button>
              </div>
            )}
        </div>
      )}

      {competenze.length > 0 && members.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <SkillRadarChart
            data={radarDataForPillar}
            title={`${pillar.sigla} — Skill Matrix Pillar`}
            subtitle={`Media team · Anno ${selectedYear}`}
          />
          {selectedMemberId ? (
            <SkillRadarChart
              data={radarDataForMember}
              title={`Skill Radar Personale`}
              subtitle={members.find(m => m.user_id === selectedMemberId)?.user_name || ''}
            />
          ) : (
            <div className="bg-white rounded-xl border-2 border-dashed border-gray-300 p-8 text-center text-gray-400 flex items-center justify-center">
              <div>
                <Users size={40} className="mx-auto mb-2 opacity-50" />
                <p className="text-sm">Clicca su un nome nella tabella per vedere il suo radar personale</p>
              </div>
            </div>
          )}
        </div>
      )}

      {showConfigCompetenze && (
        <ConfigCompetenzeModal
          pillar={pillar}
          color={color}
          competenze={competenze}
          onClose={() => setShowConfigCompetenze(false)}
          onSaved={() => { loadCompetenze(); loadMatrix() }}
        />
      )}

      {showImport && (
        <SkillMatrixImport
          pillar={pillar}
          color={color}
          anno={selectedYear}
          onClose={() => setShowImport(false)}
          onDone={handleImportDone}
        />
      )}

      {showAddMember && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md">
            <div className="px-5 py-3 border-b flex justify-between items-center" style={{ backgroundColor: color, color: 'white' }}>
              <h3 className="font-bold">Aggiungi membro</h3>
              <button onClick={() => setShowAddMember(false)} className="hover:bg-white hover:bg-opacity-20 p-1 rounded">
                <X size={18} />
              </button>
            </div>
            <div className="p-5">
              <UserPicker
                value={null}
                onChange={addMember}
                mode="single"
                placeholder="Cerca utente da aggiungere..."
              />
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function LevelCell({ value, onChange, bg = '', borderR = false, disabled = false, readOnly = false }) {
  const numValue = Number(value)
  const livello = LIVELLI.find(l => l.v === numValue)
  const tooltip = disabled ? "Valore ereditato dall anno precedente (non modificabile)" : ""
  return (
    <td
      className={`border-b p-0 ${borderR ? 'border-r' : ''} ${bg}`}
      style={{ minWidth: 30, width: 30 }}
      title={tooltip}
    >
      <select
        value={value ?? ''}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled || readOnly}
          className={`w-full h-full px-1 py-1 text-center text-xs font-bold border-0 bg-transparent focus:outline-none focus:ring-2 focus:ring-blue-400 ${readOnly ? 'appearance-none cursor-default' : disabled ? 'cursor-not-allowed opacity-80' : 'cursor-pointer'}`}
        style={{
          backgroundColor: livello?.color || 'transparent',
          color: livello?.text || '#6b7280',
        }}
      >
        <option value="">—</option>
        {LIVELLI.map(l => (
          <option key={l.v} value={l.v}>{l.v}</option>
        ))}
      </select>
    </td>
  )
}

function ConfigCompetenzeModal({ pillar, color, competenze, onClose, onSaved }) {
  const [items, setItems] = useState(competenze)

  async function addCompetenza(categoria_id) {
    try {
      const res = await api.post(`/pillars/${pillar._id}/skill-competenze`, {
        label: '',
        categoria_id,
        ordine: items.length,
      })
      setItems([...items, res.data])
    } catch (err) {
      alert('Errore: ' + err.message)
    }
  }

  function updateLocalItem(id, updates) {
    setItems(prev => prev.map(i => i._id === id ? { ...i, ...updates } : i))
    scheduleSave(id, updates)
  }

  function scheduleSave(id, updates) {
    const timerKey = `_saveTimer_${id}`
    if (window[timerKey]) clearTimeout(window[timerKey])
    window[timerKey] = setTimeout(async () => {
      try {
        await api.put(`/pillars/${pillar._id}/skill-competenze/${id}`, updates)
      } catch (err) {
        console.error('Errore salvataggio:', err)
      }
    }, 600)
  }

  async function removeCompetenza(id) {
    if (!confirm('Eliminare questa competenza?')) return
    try {
      await api.delete(`/pillars/${pillar._id}/skill-competenze/${id}`)
      setItems(items.filter(i => i._id !== id))
    } catch (err) {
      alert('Errore: ' + err.message)
    }
  }

  function handleClose() {
    onSaved()
    onClose()
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-3xl max-h-[90vh] overflow-y-auto">
        <div className="px-5 py-3 border-b flex justify-between items-center sticky top-0 z-10" style={{ backgroundColor: color, color: 'white' }}>
          <h3 className="font-bold">Configura Competenze — {pillar.sigla}</h3>
          <button onClick={handleClose} className="hover:bg-white hover:bg-opacity-20 p-1 rounded">
            <X size={18} />
          </button>
        </div>
        <div className="p-5 space-y-4">
          <div className="text-sm text-gray-600">
            Aggiungi le competenze specifiche del pillar dentro le 6 categorie standard LPW.
          </div>
          {CATEGORIE.map(cat => {
            const catItems = items.filter(i => i.categoria_id === cat.id)
            return (
              <div key={cat.id} className="border rounded-lg overflow-hidden">
                <div
                  className="px-3 py-2 flex justify-between items-center text-white font-bold text-sm"
                  style={{ backgroundColor: cat.color }}
                >
                  <span>{cat.label}</span>
                  <button
                    onClick={() => addCompetenza(cat.id)}
                    className="text-xs bg-white bg-opacity-20 hover:bg-opacity-30 px-2 py-1 rounded flex items-center gap-1"
                  >
                    <Plus size={12} /> Aggiungi
                  </button>
                </div>
                <div className="p-2 space-y-1">
                  {catItems.length === 0 ? (
                    <div className="text-xs text-gray-400 italic py-2 text-center">
                      Nessuna competenza in questa categoria
                    </div>
                  ) : (
                    catItems.map(item => (
                      <div key={item._id} className="grid grid-cols-12 gap-2 items-center p-1 hover:bg-gray-50 rounded">
                        <input
                          value={item.label || ''}
                          onChange={(e) => updateLocalItem(item._id, { label: e.target.value })}
                          className="col-span-8 border rounded px-2 py-1 text-sm"
                          placeholder="Nome competenza"
                        />
                        <select
                          value={item.categoria_id || ''}
                          onChange={(e) => updateLocalItem(item._id, { categoria_id: e.target.value })}
                          className="col-span-3 border rounded px-2 py-1 text-xs"
                        >
                          {CATEGORIE.map(c => (
                            <option key={c.id} value={c.id}>{c.label}</option>
                          ))}
                        </select>
                        <button
                          onClick={() => removeCompetenza(item._id)}
                          className="col-span-1 text-red-500 hover:bg-red-50 p-1 rounded justify-self-center"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )
          })}
          <div className="flex justify-end pt-3 border-t">
            <button
              onClick={handleClose}
              className="px-4 py-2 rounded-lg text-white"
              style={{ backgroundColor: color }}
            >
              Fatto
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
