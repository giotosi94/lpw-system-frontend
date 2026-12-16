import { useCallback, useEffect, useState } from 'react'
import { ChevronDown, ChevronUp, Edit2, Plus, Settings, Trash2, X } from 'lucide-react'
import api from '../../services/api'
import {
  CATEGORIE,
  MESI,
  UNITA_COMUNI,
  annoStorici,
  categoriaInfo,
  formToPayload,
  formatNumber,
  meseLabel,
  rowToForm,
  safeHref,
  ytdStatus,
} from './pillarKpiUtils'

const KPI_CSS = `
.pkt-scroll{overflow-x:auto;padding-bottom:4px}
.pkt-frame{background:#fff;border:2px solid #000;min-width:1000px;color:#000}
.pkt-title{padding:6px 8px;text-align:center;font-weight:800;font-size:18px;color:#e11d1d;border-bottom:1px solid #000}
.pkt-table{border-collapse:collapse;width:100%;font-size:12px}
.pkt-table th,.pkt-table td{border:1px solid #000;padding:3px 6px;text-align:center;vertical-align:middle;line-height:1.25}
.pkt-table thead th{background:#ffc000;font-weight:800;font-size:11px}
.pkt-table thead th.pkt-sep,.pkt-table td.pkt-sep{width:8px;min-width:8px;padding:0;background:#bfbfbf}
.pkt-table tbody td{height:38px}
.pkt-kmi{width:46px}
.pkt-cat{width:30px;padding:2px!important}
.pkt-catbox{display:flex;align-items:center;justify-content:center;min-height:34px;color:#fff;font-weight:800;font-size:12px}
.pkt-catbox.pkt-kai{background:#fff;color:#000;font-size:10px}
.pkt-name{text-align:left!important;font-weight:700;min-width:190px}
.pkt-unit{color:#1f4e9c;font-weight:600;min-width:56px}
.pkt-num{font-weight:700;min-width:54px}
.pkt-target{font-weight:700;color:#1f6fc2;min-width:58px}
.pkt-ok{color:#14a44d!important;font-weight:800}
.pkt-ko{color:#e11d1d!important;font-weight:800}
.pkt-link{color:#1f6fc2;text-decoration:underline;font-size:14px}
.pkt-arrow{font-size:16px;font-weight:900;width:56px}
.pkt-actions{white-space:nowrap;width:112px;min-width:112px;padding:3px 4px!important;background:#fafafa}
.pkt-actions button{display:inline-block;width:23px;height:23px;padding:0;margin:0 1px;border:0;border-radius:6px;background:transparent;color:#4b5563;cursor:pointer;text-align:center;line-height:1;vertical-align:middle}
.pkt-actions button svg{display:inline-block;vertical-align:middle}
.pkt-actions button:hover:not(:disabled){background:#e5e7eb;color:#111}
.pkt-actions button:disabled{opacity:.3;cursor:default}
.pkt-actions button.pkt-del{color:#dc2626}
.pkt-actions button.pkt-del:hover{background:#fee2e2}
.pkt-edit tbody tr:hover td:not(.pkt-sep):not(.pkt-cat):not(.pkt-actions){background:#fffbea}
.pkt-empty{height:60px!important;color:#6b7280;font-style:italic}
.pkt-legend{display:flex;flex-wrap:wrap;justify-content:flex-end;gap:2px 18px;margin-top:8px;font-size:11px;font-weight:700}
`

function EconomicIcon() {
  return (
    <svg width="28" height="27" viewBox="0 0 28 27" fill="none" stroke="#111" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="20" cy="8" r="6.2" />
      <path d="M20 5v6M22.2 6.3c-.5-.7-1.3-1-2.2-1s-2 .5-2 1.6c0 2.3 4.4 1.3 4.4 3.6 0 1.1-1.1 1.6-2.3 1.6-.9 0-1.8-.4-2.3-1.1" strokeWidth="1.1" />
      <path d="M1 19.5l4.2-2.6c.8-.5 1.7-.7 2.6-.7H15c1.2 0 2 1 1.7 2-.2.8-.9 1.3-1.8 1.3h-4.6" />
      <path d="M8.3 21.2l3.8-.1c.9 0 1.7-.3 2.4-.9l5.2-4.4c.8-.7 1.9-.5 2.5.3.5.7.3 1.6-.3 2.2l-6.1 5.6c-.6.5-1.3.8-2.1.8H5.3L1 24.7" />
    </svg>
  )
}

function BarsIcon() {
  return (
    <svg width="28" height="27" viewBox="0 0 28 27" fill="#111" aria-hidden="true">
      <rect x="2" y="17" width="4.2" height="8" rx=".6" />
      <rect x="9" y="12" width="4.2" height="13" rx=".6" />
      <rect x="16" y="7" width="4.2" height="18" rx=".6" />
      <rect x="23" y="2" width="4.2" height="23" rx=".6" />
    </svg>
  )
}

function KmiIcon({ type }) {
  if (type === 'economico') return <EconomicIcon />
  if (type === 'grafico') return <BarsIcon />
  return null
}

function errorText(err, fallback) {
  const detail = err && err.response && err.response.data ? err.response.data.detail : null
  if (typeof detail === 'string') return detail
  if (Array.isArray(detail) && detail.length) return detail.map(item => item.msg).filter(Boolean).join(' · ')
  return fallback
}

function Modal({ title, subtitle, onClose, children }) {
  useEffect(() => {
    const onKey = event => { if (event.key === 'Escape') onClose() }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])
  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div role="dialog" aria-modal="true" aria-label={title} className="bg-white rounded-xl w-full max-w-3xl max-h-[90vh] overflow-y-auto shadow-2xl">
        <div className="bg-primary text-white px-5 py-3 rounded-t-xl flex items-center justify-between gap-3 sticky top-0 z-10">
          <div className="min-w-0">
            <h2 className="text-lg font-bold">{title}</h2>
            {subtitle && <p className="text-xs opacity-80 truncate">{subtitle}</p>}
          </div>
          <button type="button" onClick={onClose} aria-label="Chiudi" className="p-1.5 rounded hover:bg-primary-light"><X size={20} /></button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  )
}

function Toggle({ active, onClick, children, title }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      title={title}
      className={`px-3 py-1.5 rounded-lg text-sm border transition-colors ${active ? 'bg-primary text-white border-primary' : 'bg-white text-gray-700 border-warm-border hover:border-primary'}`}
    >
      {children}
    </button>
  )
}

function Field({ label, children }) {
  return (
    <label className="block">
      <span className="block text-xs font-medium text-gray-600 mb-1">{label}</span>
      {children}
    </label>
  )
}

const inputClass = 'w-full border rounded-lg px-3 py-2 text-sm'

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
  const [editMode, setEditMode] = useState(false)
  const [editor, setEditor] = useState(null)
  const [showSettings, setShowSettings] = useState(false)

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
  const anni = annoStorici(config)
  const mese = meseLabel(config)
  const anno = String(config.anno_corrente)
  const precedente = String(config.anno_corrente - 1)
  const rimandoSpan = anni.length + 1 + 2 + 1 + 3
  const totalCols = 1 + 2 + 1 + anni.length + 1 + 2 + 1 + 3 + 1 + (editMode ? 1 : 0)
  const title = `${String(pillar.label || pillar.sigla || '').toUpperCase()} KPIs / KAIs`

  return (
    <div className="lpw-card p-4 space-y-3">
      <style>{KPI_CSS}</style>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="lpw-section-title flex-1">KPI / KAI del pilastro {pillar.sigla}</h3>
        <div className="flex flex-wrap items-center gap-2">
          {editMode && (
            <button type="button" onClick={() => setEditor({ row: null })} className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-sm text-white hover:bg-primary-light">
              <Plus size={15} /> Aggiungi indicatore
            </button>
          )}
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

      {message && <p role="alert" className="text-sm text-red-700">{message}</p>}

      <div className="pkt-scroll">
        <div className="pkt-frame">
          <div className="pkt-title">{title}</div>
          <table className={`pkt-table ${editMode ? 'pkt-edit' : ''}`} aria-label={`Indicatori KPI e KAI del pilastro ${pillar.sigla}`}>
            <thead>
              <tr>
                <th rowSpan={2} className="pkt-kmi">KMI</th>
                <th rowSpan={2} colSpan={2}>KPI/KAI</th>
                <th rowSpan={2}>Measure Unit</th>
                <th colSpan={anni.length} aria-hidden="true" />
                <th rowSpan={2} className="pkt-sep" aria-hidden="true" />
                <th colSpan={2}>YTD {mese}</th>
                <th rowSpan={2} className="pkt-sep" aria-hidden="true" />
                <th rowSpan={2}>Target YTD {mese}</th>
                <th rowSpan={2}>TGT {anno}</th>
                <th rowSpan={2}>Vision {config.vision_anno}</th>
                <th rowSpan={2}>Better IF</th>
                {editMode && <th rowSpan={2} className="pkt-actions"><span className="sr-only">Azioni</span></th>}
              </tr>
              <tr>
                {anni.map(year => <th key={year}>{year}</th>)}
                <th>{precedente}</th>
                <th>{anno}</th>
              </tr>
            </thead>
            <tbody>
              {righe.length === 0 && (
                <tr>
                  <td colSpan={totalCols} className="pkt-empty">
                    {editMode ? 'Nessun indicatore: premi “Aggiungi indicatore”.' : 'Nessun indicatore. Premi “Modifica” per aggiungere il primo.'}
                  </td>
                </tr>
              )}
              {righe.map((row, index) => {
                const categoria = categoriaInfo(row.categoria)
                const status = ytdStatus(row, config)
                const href = row.rimando ? safeHref(row.rimando.url) : null
                const decimali = row.decimali
                const unita = row.unita
                const valori = row.valori_anni || {}
                const ytd = row.ytd || {}
                return (
                  <tr key={row._id}>
                    <td className="pkt-kmi"><div className="flex items-center justify-center"><KmiIcon type={row.kmi_icona} /></div></td>
                    <td className="pkt-cat">
                      {row.tipo === 'KAI'
                        ? <div className="pkt-catbox pkt-kai">KAI</div>
                        : categoria && <div className="pkt-catbox" style={{ backgroundColor: categoria.color }} title={categoria.label}>{categoria.id}</div>}
                    </td>
                    <td className="pkt-name">{row.nome}</td>
                    <td className="pkt-unit">{unita}</td>
                    {row.rimando ? (
                      <td colSpan={rimandoSpan}>
                        {href
                          ? <a href={href} target={href.startsWith('/') ? undefined : '_blank'} rel="noopener noreferrer" className="pkt-link">{row.rimando.testo}</a>
                          : <span className="pkt-link">{row.rimando.testo}</span>}
                      </td>
                    ) : (
                      <>
                        {anni.map(year => <td key={year} className="pkt-num">{formatNumber(valori[year], decimali, unita)}</td>)}
                        <td className="pkt-sep" />
                        <td className="pkt-num">{formatNumber(ytd[precedente], decimali, unita)}</td>
                        <td className={`pkt-num ${status === 'ok' ? 'pkt-ok' : status === 'ko' ? 'pkt-ko' : ''}`}>{formatNumber(ytd[anno], decimali, unita)}</td>
                        <td className="pkt-sep" />
                        <td className="pkt-target">{formatNumber(row.target_ytd ? row.target_ytd[anno] : null, decimali, unita)}</td>
                        <td className="pkt-target">{formatNumber(row.target_anno ? row.target_anno[anno] : null, decimali, unita)}</td>
                        <td className="pkt-target">{formatNumber(row.vision, decimali, unita)}</td>
                      </>
                    )}
                    <td className="pkt-arrow" aria-label={row.direzione === 'giu' ? 'Meglio se più basso' : 'Meglio se più alto'}>{row.direzione === 'giu' ? '↓' : '↑'}</td>
                    {editMode && (
                      <td className="pkt-actions">
                        <button type="button" onClick={() => moveRow(index, -1)} disabled={index === 0} aria-label={`Sposta su ${row.nome}`}><ChevronUp size={15} /></button>
                        <button type="button" onClick={() => moveRow(index, 1)} disabled={index === righe.length - 1} aria-label={`Sposta giù ${row.nome}`}><ChevronDown size={15} /></button>
                        <button type="button" onClick={() => setEditor({ row })} aria-label={`Modifica ${row.nome}`}><Edit2 size={15} /></button>
                        <button type="button" onClick={() => removeRow(row)} className="pkt-del" aria-label={`Elimina ${row.nome}`}><Trash2 size={15} /></button>
                      </td>
                    )}
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        <div className="pkt-legend">
          <span className="pkt-ok">GREEN → BETTER THAN TARGET YTD</span>
          <span className="pkt-ko">RED → WORSE THAN TARGET YTD</span>
        </div>
      </div>

      {editor && <RigaEditor row={editor.row} config={config} onClose={() => setEditor(null)} onSave={saveRow} />}
      {showSettings && <ImpostazioniModal config={config} onClose={() => setShowSettings(false)} onSave={saveConfig} />}
    </div>
  )
}
