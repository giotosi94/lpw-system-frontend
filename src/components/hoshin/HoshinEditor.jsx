import { useMemo, useState } from 'react'
import { ChevronDown, ChevronUp, Plus, Trash2 } from 'lucide-react'
import { Field, Modal, Toggle, inputClass } from '../pillar/KpiUi'
import { CAMPI, CAMPI_TESTO, siglaCanonica, suggerimenti } from './hoshinUtils'

function formIniziale(row, prefill, config) {
  const base = row || prefill || {}
  const form = { pilastri: [...(base.pilastri || [])], kpi: row ? row.kpi || '' : '', valori: {} }
  CAMPI_TESTO.filter(key => key !== 'kpi').forEach(key => { form[key] = base[key] || '' })
  form.modo = row && row.testo_unico ? 'unico' : 'valori'
  form.testo_unico = row && row.testo_unico ? row.testo_unico : ''
  ;(config.colonne || []).forEach(colonna => {
    form.valori[colonna.id] = row && row.valori && row.valori[colonna.id] ? row.valori[colonna.id].t || '' : ''
  })
  return form
}

export function RigaEditor({ row, prefill, config, righe, pillars, onClose, onSave }) {
  const [form, setForm] = useState(() => formIniziale(row, prefill, config))
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const colonne = config.colonne || []
  const set = patch => setForm(current => ({ ...current, ...patch }))
  const liste = useMemo(() => {
    const result = {}
    CAMPI.forEach(campo => { result[campo.key] = suggerimenti(righe, campo.key) })
    return result
  }, [righe])
  const attivi = useMemo(() => [...pillars].sort((a, b) => String(a.sigla).localeCompare(String(b.sigla), 'it')), [pillars])
  const noti = new Set(attivi.map(pillar => siglaCanonica(pillar.sigla)))
  const extra = form.pilastri.filter(sigla => !noti.has(siglaCanonica(sigla)))

  function togglePilastro(sigla) {
    const chiave = siglaCanonica(sigla)
    const presente = form.pilastri.some(item => siglaCanonica(item) === chiave)
    set({ pilastri: presente ? form.pilastri.filter(item => siglaCanonica(item) !== chiave) : [...form.pilastri, sigla] })
  }

  async function submit(event) {
    event.preventDefault()
    if (saving) return
    if (!form.kpi.trim()) { setError('Il CONTROL ITEM (KPI) è obbligatorio.'); return }
    if (form.modo === 'unico' && !form.testo_unico.trim()) { setError('Scrivi il testo da mostrare al posto dei valori.'); return }
    const valori = {}
    colonne.forEach(colonna => {
      const testo = String(form.valori[colonna.id] || '').trim()
      const nota = row && row.valori && row.valori[colonna.id] ? row.valori[colonna.id].nota : null
      if (testo || nota) valori[colonna.id] = { t: testo, nota: nota || null }
    })
    const payload = { pilastri: form.pilastri, kpi: form.kpi.trim(), valori, note: row ? row.note || {} : {}, testo_unico: form.modo === 'unico' ? form.testo_unico.trim() : null }
    CAMPI_TESTO.filter(key => key !== 'kpi').forEach(key => { payload[key] = String(form[key] || '').trim() })
    setSaving(true)
    setError('')
    try {
      await onSave(payload)
    } catch (err) {
      setError(err.message)
      setSaving(false)
    }
  }

  const campoTesto = campo => (
    <Field key={campo.key} label={campo.key === 'vision_anno' ? config.vision_label || 'Strategy Vision' : campo.label}>
      <input list={`hk-list-${campo.key}`} value={form[campo.key]} onChange={event => set({ [campo.key]: event.target.value })} maxLength={600} className={inputClass} />
      <datalist id={`hk-list-${campo.key}`}>{(liste[campo.key] || []).map(item => <option key={item} value={item} />)}</datalist>
    </Field>
  )

  return (
    <Modal title={row ? 'Modifica riga Hoshin' : 'Nuova riga Hoshin'} subtitle={row ? row.kpi : undefined} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {CAMPI.filter(campo => campo.key !== 'pilastri' && campo.key !== 'owner').map(campoTesto)}
        </div>
        <div>
          <span className="block text-xs font-medium text-gray-600 mb-1">Pillar</span>
          <div className="flex flex-wrap gap-2">
            {attivi.map(pillar => (
              <Toggle key={pillar._id} active={form.pilastri.some(item => siglaCanonica(item) === siglaCanonica(pillar.sigla))} onClick={() => togglePilastro(pillar.sigla)} title={pillar.label}>{pillar.sigla}</Toggle>
            ))}
            {extra.map(sigla => (
              <Toggle key={sigla} active onClick={() => togglePilastro(sigla)} title="Sigla non collegata a un pilastro: clicca per toglierla">{sigla} ✕</Toggle>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_2fr]">
          {campoTesto(CAMPI.find(campo => campo.key === 'owner'))}
          <Field label="CONTROL ITEMS (KPI) *">
            <input autoFocus value={form.kpi} onChange={event => set({ kpi: event.target.value })} maxLength={600} className={inputClass} />
          </Field>
        </div>
        <div>
          <span className="block text-xs font-medium text-gray-600 mb-1">Contenuto delle colonne</span>
          <div className="flex gap-2">
            <Toggle active={form.modo === 'valori'} onClick={() => set({ modo: 'valori' })}>Valori</Toggle>
            <Toggle active={form.modo === 'unico'} onClick={() => set({ modo: 'unico' })}>Testo unico</Toggle>
          </div>
        </div>
        {form.modo === 'unico' ? (
          <div className="rounded-lg border border-warm-border bg-background/40 p-3 space-y-2">
            <Field label="Testo su tutte le colonne *">
              <input value={form.testo_unico} onChange={event => set({ testo_unico: event.target.value })} maxLength={200} placeholder="Detail by line" className={inputClass} />
            </Field>
            <p className="text-xs text-gray-500">Come nel file per OEE e Productivity: una sola cella su tutte le colonne. I valori già inseriti restano salvati.</p>
          </div>
        ) : colonne.length === 0 ? (
          <p className="text-sm text-gray-500">Nessuna colonna: aggiungile da Impostazioni.</p>
        ) : (
          <div className="rounded-lg border border-warm-border bg-background/40 p-3 space-y-2">
            <p className="text-xs text-gray-500">Scrivi i valori come vuoi vederli (88,6% · 2113 · NA). Lascia vuoto dove non c’è il dato.</p>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {colonne.map(colonna => (
                <Field key={colonna.id} label={colonna.label}>
                  <input value={form.valori[colonna.id] || ''} onChange={event => set({ valori: { ...form.valori, [colonna.id]: event.target.value } })} maxLength={200} className={inputClass} />
                </Field>
              ))}
            </div>
          </div>
        )}
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        <div className="flex justify-end gap-2 border-t pt-4">
          <button type="button" onClick={onClose} disabled={saving} className="px-4 py-2 border rounded-lg text-sm disabled:opacity-50">Annulla</button>
          <button type="submit" disabled={saving} className="px-5 py-2 bg-primary text-white rounded-lg text-sm hover:bg-primary-light disabled:opacity-50">{saving ? 'Salvo...' : 'Salva'}</button>
        </div>
      </form>
    </Modal>
  )
}

export function ImpostazioniModal({ config, righe, onClose, onSave }) {
  const [colonne, setColonne] = useState(() => (config.colonne || []).map(colonna => ({ ...colonna, chiave: colonna.id })))
  const [vision, setVision] = useState(config.vision_label || 'Strategy Vision')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [contatore, setContatore] = useState(0)

  function aggiorna(indice, label) {
    setColonne(colonne.map((colonna, posizione) => (posizione === indice ? { ...colonna, label } : colonna)))
  }

  function sposta(indice, delta) {
    const destinazione = indice + delta
    if (destinazione < 0 || destinazione >= colonne.length) return
    const prossime = [...colonne]
    const spostata = prossime[indice]
    prossime[indice] = prossime[destinazione]
    prossime[destinazione] = spostata
    setColonne(prossime)
  }

  function aggiungi() {
    setColonne([...colonne, { id: null, label: '', chiave: `nuova-${contatore}` }])
    setContatore(contatore + 1)
  }

  async function submit(event) {
    event.preventDefault()
    if (saving) return
    const pulite = colonne.map(colonna => ({ id: colonna.id, label: colonna.label.trim() }))
    if (pulite.some(colonna => !colonna.label)) { setError('Ogni colonna deve avere un nome.'); return }
    const nomi = pulite.map(colonna => colonna.label.toLowerCase())
    if (new Set(nomi).size !== nomi.length) { setError('Due colonne hanno lo stesso nome.'); return }
    const restano = new Set(pulite.map(colonna => colonna.id).filter(Boolean))
    const tolte = (config.colonne || []).filter(colonna => !restano.has(colonna.id))
    const valoriPersi = tolte.reduce((somma, colonna) => somma + righe.filter(row => row.valori && row.valori[colonna.id]).length, 0)
    if (tolte.length && valoriPersi > 0 && !window.confirm(`Togli ${tolte.map(colonna => `«${colonna.label}»`).join(', ')}: verranno cancellati ${valoriPersi} valori. Continuare?`)) return
    setSaving(true)
    setError('')
    try {
      await onSave({ colonne: pulite, vision_label: vision.trim() || 'Strategy Vision' })
    } catch (err) {
      setError(err.message)
      setSaving(false)
    }
  }

  return (
    <Modal title="Impostazioni Hoshin Kanri" subtitle="Colonne dei valori e intestazione della Strategy Vision" onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <Field label="Intestazione della colonna Strategy Vision (anno)">
          <input value={vision} onChange={event => setVision(event.target.value)} maxLength={40} className={inputClass} />
        </Field>
        <div>
          <span className="block text-xs font-medium text-gray-600 mb-1">Colonne dei valori, nell’ordine della tabella</span>
          <div className="space-y-2">
            {colonne.map((colonna, indice) => (
              <div key={colonna.chiave} className="flex items-center gap-2">
                <input aria-label={`Nome colonna ${indice + 1}`} value={colonna.label} onChange={event => aggiorna(indice, event.target.value)} maxLength={40} placeholder="2027 TARGET" className={inputClass} />
                <button type="button" onClick={() => sposta(indice, -1)} disabled={indice === 0} aria-label={`Sposta su ${colonna.label}`} className="p-2 rounded hover:bg-gray-100 disabled:opacity-30"><ChevronUp size={16} /></button>
                <button type="button" onClick={() => sposta(indice, 1)} disabled={indice === colonne.length - 1} aria-label={`Sposta giù ${colonna.label}`} className="p-2 rounded hover:bg-gray-100 disabled:opacity-30"><ChevronDown size={16} /></button>
                <button type="button" onClick={() => setColonne(colonne.filter((_, posizione) => posizione !== indice))} aria-label={`Togli ${colonna.label || 'colonna'}`} className="p-2 rounded text-red-600 hover:bg-red-50"><Trash2 size={16} /></button>
              </div>
            ))}
          </div>
          <button type="button" onClick={aggiungi} className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-warm-border bg-white px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50"><Plus size={15} /> Aggiungi colonna</button>
        </div>
        <p className="text-xs text-gray-500">Rinominare una colonna non cambia i valori. Togliere una colonna cancella i suoi valori.</p>
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        <div className="flex justify-end gap-2 border-t pt-4">
          <button type="button" onClick={onClose} disabled={saving} className="px-4 py-2 border rounded-lg text-sm disabled:opacity-50">Annulla</button>
          <button type="submit" disabled={saving} className="px-5 py-2 bg-primary text-white rounded-lg text-sm hover:bg-primary-light disabled:opacity-50">{saving ? 'Salvo...' : 'Salva'}</button>
        </div>
      </form>
    </Modal>
  )
}
