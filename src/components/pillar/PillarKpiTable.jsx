import { useCallback, useEffect, useState } from 'react'
import { ChevronDown, ChevronUp, Edit2, Plus, Settings, Trash2, Upload } from 'lucide-react'
import api from '../../services/api'
import {
  CATEGORIE,
  MESI,
  UNITA_COMUNI,
  annoStorici,
  formToPayload,
  meseLabel,
  rowToForm,
} from './pillarKpiUtils'
import { BarsIcon, EconomicIcon, Field, KpiGrid, Modal, Toggle, errorText, inputClass } from './KpiUi'
import PillarKpiImport from './PillarKpiImport'

function RigaEditor({ row, config, onClose, onSave }) {
  const [form, setForm] = useState(() => rowToForm(row, config))
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const anni = annoStorici(config)
  const mese = meseLabel(config)
  const anno = config.anno_corrente
  const set = patch => setForm(current => ({ ...current, ...patch }))
  const setAnno = (year, value) => setForm(current => ({ ...current, anni: { ...current.anni, [year]: value } }))

  async function submit(event) {
    event.preventDefault()
    if (saving) return
    const result = formToPayload(form, config, row)
    if (result.error) {
      setError(result.error)
      return
    }
    setSaving(true)
    setError('')
    try {
      await onSave(result.payload)
    } catch (err) {
      setError(err.message)
      setSaving(false)
    }
  }

  const numberInput = (label, key) => (
    <Field label={label}>
      <input inputMode="decimal" value={form[key]} onChange={event => set({ [key]: event.target.value })} className={inputClass} />
    </Field>
  )

  return (
    <Modal title={row ? 'Modifica indicatore' : 'Nuovo indicatore'} subtitle={row ? row.nome : undefined} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <div>
          <span className="block text-xs font-medium text-gray-600 mb-1">Tipo</span>
          <div className="flex gap-2">
            <Toggle active={form.tipo === 'KPI'} onClick={() => set({ tipo: 'KPI' })}>KPI</Toggle>
            <Toggle active={form.tipo === 'KAI'} onClick={() => set({ tipo: 'KAI' })}>KAI</Toggle>
          </div>
        </div>

        {form.tipo === 'KPI' && (
          <div>
            <span className="block text-xs font-medium text-gray-600 mb-1">Categoria</span>
            <div className="flex flex-wrap gap-2">
              <Toggle active={!form.categoria} onClick={() => set({ categoria: '' })}>Nessuna</Toggle>
              {CATEGORIE.map(item => (
                <Toggle key={item.id} active={form.categoria === item.id} onClick={() => set({ categoria: item.id })} title={item.label}>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="inline-block h-3 w-3 rounded-sm" style={{ backgroundColor: item.color }} />
                    {item.id} · {item.label}
                  </span>
                </Toggle>
              ))}
            </div>
          </div>
        )}

        <div>
          <span className="block text-xs font-medium text-gray-600 mb-1">Icona KMI</span>
          <div className="flex flex-wrap gap-2">
            <Toggle active={!form.kmi_icona} onClick={() => set({ kmi_icona: '' })}>Nessuna</Toggle>
            <Toggle active={form.kmi_icona === 'economico'} onClick={() => set({ kmi_icona: 'economico' })}>
              <span className="inline-flex items-center gap-2"><span className={form.kmi_icona === 'economico' ? 'rounded bg-white p-0.5' : ''}><EconomicIcon /></span> Mano con $</span>
            </Toggle>
            <Toggle active={form.kmi_icona === 'grafico'} onClick={() => set({ kmi_icona: 'grafico' })}>
              <span className="inline-flex items-center gap-2"><span className={form.kmi_icona === 'grafico' ? 'rounded bg-white p-0.5' : ''}><BarsIcon /></span> Grafico a barre</span>
            </Toggle>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_160px]">
          <Field label="Nome indicatore *">
            <input autoFocus value={form.nome} onChange={event => set({ nome: event.target.value })} maxLength={160} className={inputClass} />
          </Field>
          <Field label="Unità di misura">
            <input list="pkt-unita" value={form.unita} onChange={event => set({ unita: event.target.value })} maxLength={20} className={inputClass} />
            <datalist id="pkt-unita">{UNITA_COMUNI.map(item => <option key={item} value={item} />)}</datalist>
          </Field>
        </div>

        <div className="flex flex-wrap items-end gap-4">
          <div>
            <span className="block text-xs font-medium text-gray-600 mb-1">Meglio se</span>
            <div className="flex gap-2">
              <Toggle active={form.direzione === 'su'} onClick={() => set({ direzione: 'su' })}>↑ più alto</Toggle>
              <Toggle active={form.direzione === 'giu'} onClick={() => set({ direzione: 'giu' })}>↓ più basso</Toggle>
            </div>
          </div>
          <Field label="Decimali mostrati">
            <select value={form.decimali} onChange={event => set({ decimali: Number(event.target.value) })} className="border rounded-lg px-3 py-2 text-sm">
              {[0, 1, 2, 3].map(item => <option key={item} value={item}>{item}</option>)}
            </select>
          </Field>
        </div>

        <div>
          <span className="block text-xs font-medium text-gray-600 mb-1">Contenuto della riga</span>
          <div className="flex gap-2">
            <Toggle active={form.modo === 'valori'} onClick={() => set({ modo: 'valori' })}>Valori</Toggle>
            <Toggle active={form.modo === 'rimando'} onClick={() => set({ modo: 'rimando' })}>Rimando (link)</Toggle>
          </div>
        </div>

        {form.modo === 'rimando' ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 rounded-lg border border-warm-border bg-background/40 p-3">
            <Field label="Testo mostrato *">
              <input value={form.rimando_testo} onChange={event => set({ rimando_testo: event.target.value })} maxLength={120} placeholder="Dashboard Operation" className={inputClass} />
            </Field>
            <Field label="Link (facoltativo)">
              <input value={form.rimando_url} onChange={event => set({ rimando_url: event.target.value })} maxLength={500} placeholder="https://..." className={inputClass} />
            </Field>
            <p className="sm:col-span-2 text-xs text-gray-500">Al posto dei valori la tabella mostra questo testo, come per OEE e Productivity. I valori già inseriti restano salvati.</p>
          </div>
        ) : (
          <div className="space-y-3 rounded-lg border border-warm-border bg-background/40 p-3">
            <p className="text-xs text-gray-500">Decimali con la virgola (0,95). Lascia vuoto dove non c’è il dato: nella tabella compare “-”.</p>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              {anni.map(year => (
                <Field key={year} label={String(year)}>
                  <input inputMode="decimal" value={form.anni[year] ?? ''} onChange={event => setAnno(year, event.target.value)} className={inputClass} />
                </Field>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
              {numberInput(`YTD ${mese} ${anno - 1}`, 'ytd_prec')}
              {numberInput(`YTD ${mese} ${anno}`, 'ytd_corr')}
              {numberInput(`Target YTD ${mese}`, 'target_ytd')}
              {numberInput(`TGT ${anno}`, 'target_anno')}
              {numberInput(`Vision ${config.vision_anno}`, 'vision')}
            </div>
          </div>
        )}

        <Field label="Origine dei dati">
          <select value={form.origine} disabled className="border rounded-lg px-3 py-2 text-sm bg-gray-100 text-gray-600">
            <option value="manuale">Manuale</option>
            <option value="interno">Interno a LPW (non ancora disponibile)</option>
            <option value="highbyte">HighByte (non ancora disponibile)</option>
          </select>
        </Field>

        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}

        <div className="flex justify-end gap-2 border-t pt-4">
          <button type="button" onClick={onClose} disabled={saving} className="px-4 py-2 border rounded-lg text-sm disabled:opacity-50">Annulla</button>
          <button type="submit" disabled={saving} className="px-5 py-2 bg-primary text-white rounded-lg text-sm hover:bg-primary-light disabled:opacity-50">
            {saving ? 'Salvo...' : 'Salva'}
          </button>
        </div>
      </form>
    </Modal>
  )
}

function ImpostazioniModal({ config, onClose, onSave }) {
  const [form, setForm] = useState({
    anno_corrente: String(config.anno_corrente),
    mese_ytd: Number(config.mese_ytd),
    anni_storici: Number(config.anni_storici),
    vision_anno: String(config.vision_anno),
  })
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  async function submit(event) {
    event.preventDefault()
    if (saving) return
    const anno = Number(form.anno_corrente)
    const vision = Number(form.vision_anno)
    if (!Number.isInteger(anno) || anno < 2000 || anno > 2100) { setError('L’anno corrente deve essere tra 2000 e 2100.'); return }
    if (!Number.isInteger(vision) || vision < 2000 || vision > 2100) { setError('L’anno della Vision deve essere tra 2000 e 2100.'); return }
    setSaving(true)
    setError('')
    try {
      await onSave({ anno_corrente: anno, mese_ytd: Number(form.mese_ytd), anni_storici: Number(form.anni_storici), vision_anno: vision })
    } catch (err) {
      setError(err.message)
      setSaving(false)
    }
  }

  return (
    <Modal title="Impostazioni tabella" subtitle="Cambiano le intestazioni, non i valori" onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Anno corrente">
            <input type="number" min="2000" max="2100" value={form.anno_corrente} onChange={event => setForm({ ...form, anno_corrente: event.target.value })} className={inputClass} />
          </Field>
          <Field label="Mese dell’YTD">
            <select value={form.mese_ytd} onChange={event => setForm({ ...form, mese_ytd: event.target.value })} className={inputClass}>
              {MESI.map((name, index) => <option key={name} value={index + 1}>{name}</option>)}
            </select>
          </Field>
          <Field label="Anni storici mostrati">
            <select value={form.anni_storici} onChange={event => setForm({ ...form, anni_storici: event.target.value })} className={inputClass}>
              {[3, 4, 5, 6, 7, 8].map(item => <option key={item} value={item}>{item}</option>)}
            </select>
          </Field>
          <Field label="Anno della Vision">
            <input type="number" min="2000" max="2100" value={form.vision_anno} onChange={event => setForm({ ...form, vision_anno: event.target.value })} className={inputClass} />
          </Field>
        </div>
        <p className="text-xs text-gray-500">I valori sono salvati per anno: se cambi l’anno corrente, quelli dell’anno precedente restano e si spostano nelle colonne storiche.</p>
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        <div className="flex justify-end gap-2 border-t pt-4">
          <button type="button" onClick={onClose} disabled={saving} className="px-4 py-2 border rounded-lg text-sm disabled:opacity-50">Annulla</button>
          <button type="submit" disabled={saving} className="px-5 py-2 bg-primary text-white rounded-lg text-sm hover:bg-primary-light disabled:opacity-50">
            {saving ? 'Salvo...' : 'Salva'}
          </button>
        </div>
      </form>
    </Modal>
  )
}

export default function PillarKpiTable({ pillar }) {
  const pillarId = pillar._id
  const [data, setData] = useState(null)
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
      const res = await api.get(`/pillars/${pillarId}/kpi-table`)
      setData(res.data)
    } catch (err) {
      setError(errorText(err, 'Impossibile caricare gli indicatori.'))
    } finally {
      setLoading(false)
    }
  }, [pillarId])

  useEffect(() => { load() }, [load])

  async function saveRow(payload) {
    try {
      if (editor.row) await api.put(`/pillars/${pillarId}/kpi-table/righe/${editor.row._id}`, payload)
      else await api.post(`/pillars/${pillarId}/kpi-table/righe`, payload)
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
      await api.put(`/pillars/${pillarId}/kpi-table/config`, values)
    } catch (err) {
      throw new Error(errorText(err, 'Salvataggio non riuscito. Riprova.'))
    }
    setShowSettings(false)
    await load()
  }

  async function removeRow(row) {
    if (!window.confirm(`Eliminare l’indicatore “${row.nome}”?`)) return
    try {
      await api.delete(`/pillars/${pillarId}/kpi-table/righe/${row._id}`)
      setMessage('')
      setNotice('')
      await load()
    } catch (err) {
      setMessage(errorText(err, 'Eliminazione non riuscita.'))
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
      await api.post(`/pillars/${pillarId}/kpi-table/righe/riordina`, { ids: next.map(item => item._id) })
      setMessage('')
    } catch (err) {
      setMessage(errorText(err, 'Riordino non riuscito.'))
      await load()
    }
  }

  async function importDone(text) {
    setShowImport(false)
    setMessage('')
    setNotice(text)
    await load()
  }

  if (loading && !data) return <div className="lpw-card p-12 text-center text-gray-400">Caricamento indicatori...</div>
  if (error && !data) {
    return (
      <div role="alert" className="lpw-card p-8 text-center space-y-3">
        <p className="text-sm text-red-700">{error}</p>
        <button type="button" onClick={load} className="px-4 py-2 border rounded-lg text-sm hover:bg-gray-50">Riprova</button>
      </div>
    )
  }

  const config = data.config
  const righe = data.righe
  const title = `${String(pillar.label || pillar.sigla || '').toUpperCase()} KPIs / KAIs`

  return (
    <div className="lpw-card p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="lpw-section-title flex-1">KPI / KAI del pilastro {pillar.sigla}</h3>
        <div className="flex flex-wrap items-center gap-2">
          {editMode && (
            <button type="button" onClick={() => setEditor({ row: null })} className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-sm text-white hover:bg-primary-light">
              <Plus size={15} /> Aggiungi indicatore
            </button>
          )}
          <button type="button" onClick={() => setShowImport(true)} className="inline-flex items-center gap-1.5 rounded-lg border border-warm-border bg-white px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50">
            <Upload size={15} /> Importa da Excel
          </button>
          <button type="button" onClick={() => setShowSettings(true)} className="inline-flex items-center gap-1.5 rounded-lg border border-warm-border bg-white px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50">
            <Settings size={15} /> Impostazioni
          </button>
          <button
            type="button"
            onClick={() => setEditMode(value => !value)}
            aria-pressed={editMode}
            className={`rounded-lg border px-3 py-1.5 text-sm ${editMode ? 'border-primary bg-primary text-white' : 'border-warm-border bg-white text-gray-700 hover:bg-gray-50'}`}
          >
            {editMode ? 'Fine modifica' : 'Modifica'}
          </button>
        </div>
      </div>

      {notice && <p role="status" className="text-sm text-green-700">{notice}</p>}
      {message && <p role="alert" className="text-sm text-red-700">{message}</p>}

      <KpiGrid
        righe={righe}
        config={config}
        title={title}
        ariaLabel={`Indicatori KPI e KAI del pilastro ${pillar.sigla}`}
        emptyText={editMode ? 'Nessun indicatore: premi “Aggiungi indicatore”.' : 'Nessun indicatore. Premi “Modifica” per aggiungere il primo, oppure “Importa da Excel”.'}
        renderActions={editMode ? (row, index) => (
          <>
            <button type="button" onClick={() => moveRow(index, -1)} disabled={index === 0} aria-label={`Sposta su ${row.nome}`}><ChevronUp size={15} /></button>
            <button type="button" onClick={() => moveRow(index, 1)} disabled={index === righe.length - 1} aria-label={`Sposta giù ${row.nome}`}><ChevronDown size={15} /></button>
            <button type="button" onClick={() => setEditor({ row })} aria-label={`Modifica ${row.nome}`}><Edit2 size={15} /></button>
            <button type="button" onClick={() => removeRow(row)} className="pkt-del" aria-label={`Elimina ${row.nome}`}><Trash2 size={15} /></button>
          </>
        ) : undefined}
      />

      {editor && <RigaEditor row={editor.row} config={config} onClose={() => setEditor(null)} onSave={saveRow} />}
      {showSettings && <ImpostazioniModal config={config} onClose={() => setShowSettings(false)} onSave={saveConfig} />}
      {showImport && <PillarKpiImport pillarId={pillarId} pillar={pillar} config={config} righeAttuali={righe.length} onClose={() => setShowImport(false)} onDone={importDone} />}
    </div>
  )
}
