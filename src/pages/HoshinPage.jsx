import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowLeft, ChevronDown, ChevronUp, Edit2, Plus, Settings, Trash2, Upload } from 'lucide-react'
import api from '../services/api'
import { errorText } from '../components/pillar/KpiUi'
import HoshinGrid from '../components/hoshin/HoshinGrid'
import HoshinImport from '../components/hoshin/HoshinImport'
import { ImpostazioniModal, RigaEditor } from '../components/hoshin/HoshinEditor'

export default function HoshinPage() {
  const navigate = useNavigate()
  const [data, setData] = useState(null)
  const [pillars, setPillars] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [notice, setNotice] = useState('')
  const [editMode, setEditMode] = useState(false)
  const [editor, setEditor] = useState(null)
  const [showSettings, setShowSettings] = useState(false)
  const [showImport, setShowImport] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [hoshin, attivi] = await Promise.all([api.get('/pillars/hoshin'), api.get('/pillars/?attivo=true')])
      setData(hoshin.data)
      setPillars(attivi.data || [])
    } catch (err) {
      setError(errorText(err, 'Impossibile caricare l’Hoshin Kanri.'))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  function avvisa(testo) {
    setNotice('')
    setMessage(testo)
  }

  async function saveRow(payload) {
    try {
      if (editor.row) await api.put(`/pillars/hoshin/righe/${editor.row._id}`, payload)
      else await api.post('/pillars/hoshin/righe', { ...payload, dopo_id: editor.dopo ? editor.dopo._id : null })
    } catch (err) {
      throw new Error(errorText(err, 'Salvataggio non riuscito. Riprova.'))
    }
    setEditor(null)
    setMessage('')
    setNotice('')
    await load()
  }

  async function saveConfig(values) {
    try {
      await api.put('/pillars/hoshin/config', values)
    } catch (err) {
      throw new Error(errorText(err, 'Salvataggio non riuscito. Riprova.'))
    }
    setShowSettings(false)
    await load()
  }

  async function removeRow(row) {
    if (!window.confirm(`Eliminare la riga “${row.kpi}”?`)) return
    try {
      await api.delete(`/pillars/hoshin/righe/${row._id}`)
      setMessage('')
      await load()
    } catch (err) {
      avvisa(errorText(err, 'Eliminazione non riuscita.'))
    }
  }

  async function moveRow(index, delta) {
    const list = data.righe
    const target = index + delta
    if (target < 0 || target >= list.length) return
    const next = [...list]
    const moved = next[index]
    next[index] = next[target]
    next[target] = moved
    setData({ ...data, righe: next })
    try {
      await api.post('/pillars/hoshin/righe/riordina', { ids: next.map(item => item._id) })
      setMessage('')
    } catch (err) {
      avvisa(errorText(err, 'Riordino non riuscito.'))
      await load()
    }
  }

  async function importDone(text) {
    setShowImport(false)
    setMessage('')
    setNotice(text)
    await load()
  }

  const indietro = (
    <button type="button" onClick={() => navigate('/pillars')} className="flex items-center gap-1 text-sm text-gray-600 hover:text-primary">
      <ArrowLeft size={16} /> Pillars
    </button>
  )

  if (loading && !data) return <div className="space-y-4">{indietro}<div className="lpw-card p-12 text-center text-gray-400">Caricamento Hoshin Kanri...</div></div>
  if (error && !data) {
    return (
      <div className="space-y-4">
        {indietro}
        <div role="alert" className="lpw-card p-8 text-center space-y-3">
          <p className="text-sm text-red-700">{error}</p>
          <button type="button" onClick={load} className="px-4 py-2 border rounded-lg text-sm hover:bg-gray-50">Riprova</button>
        </div>
      </div>
    )
  }

  const righe = data.righe
  const config = data.config

  return (
    <div className="space-y-4">
      {indietro}
      <div className="lpw-card p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="lpw-section-title flex-1">Hoshin Kanri</h1>
          <div className="flex flex-wrap items-center gap-2">
            {editMode && (
              <button type="button" onClick={() => setEditor({ row: null })} className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-sm text-white hover:bg-primary-light">
                <Plus size={15} /> Aggiungi riga
              </button>
            )}
            <button type="button" onClick={() => setShowImport(true)} className="inline-flex items-center gap-1.5 rounded-lg border border-warm-border bg-white px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50">
              <Upload size={15} /> Importa da Excel
            </button>
            <button type="button" onClick={() => setShowSettings(true)} className="inline-flex items-center gap-1.5 rounded-lg border border-warm-border bg-white px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50">
              <Settings size={15} /> Impostazioni
            </button>
            <button type="button" onClick={() => setEditMode(value => !value)} aria-pressed={editMode} className={`rounded-lg border px-3 py-1.5 text-sm ${editMode ? 'border-primary bg-primary text-white' : 'border-warm-border bg-white text-gray-700 hover:bg-gray-50'}`}>
              {editMode ? 'Fine modifica' : 'Modifica'}
            </button>
          </div>
        </div>
        {notice && <p role="status" className="text-sm text-green-700">{notice}</p>}
        {message && <p role="alert" className="text-sm text-red-700">{message}</p>}
        <HoshinGrid
          righe={righe}
          config={config}
          pillars={pillars}
          linkPilastri={!editMode}
          ariaLabel="Hoshin Kanri"
          emptyText={editMode ? 'Nessuna riga: premi “Aggiungi riga”.' : 'Nessuna riga. Premi “Importa da Excel” oppure “Modifica” per inserire la prima.'}
          renderActions={editMode ? (row, index) => (
            <>
              <button type="button" onClick={() => moveRow(index, -1)} disabled={index === 0} aria-label={`Sposta su ${row.kpi}`} title="Sposta su"><ChevronUp size={15} /></button>
              <button type="button" onClick={() => moveRow(index, 1)} disabled={index === righe.length - 1} aria-label={`Sposta giù ${row.kpi}`} title="Sposta giù"><ChevronDown size={15} /></button>
              <button type="button" onClick={() => setEditor({ row: null, dopo: row })} aria-label={`Aggiungi una riga sotto ${row.kpi}`} title="Aggiungi una riga sotto"><Plus size={15} /></button>
              <button type="button" onClick={() => setEditor({ row })} aria-label={`Modifica ${row.kpi}`} title="Modifica"><Edit2 size={15} /></button>
              <button type="button" onClick={() => removeRow(row)} className="hk-del" aria-label={`Elimina ${row.kpi}`} title="Elimina"><Trash2 size={15} /></button>
            </>
          ) : undefined}
        />
      </div>
      {editor && <RigaEditor row={editor.row} prefill={editor.dopo} config={config} righe={righe} pillars={pillars} onClose={() => setEditor(null)} onSave={saveRow} />}
      {showSettings && <ImpostazioniModal config={config} righe={righe} onClose={() => setShowSettings(false)} onSave={saveConfig} />}
      {showImport && <HoshinImport righeAttuali={righe.length} pillars={pillars} onClose={() => setShowImport(false)} onDone={importDone} />}
    </div>
  )
}
