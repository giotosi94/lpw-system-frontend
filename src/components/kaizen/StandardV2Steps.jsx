import { useEffect, useState } from 'react'
import { Plus, X } from 'lucide-react'
import api from '../../services/api'
import ParetoChart from '../pillar/ParetoChart'
import WasteReworkPareto from './WasteReworkPareto'
import ActionPlanFormShared from '../ActionPlanFormShared'
import ImageUpload from '../ImageUpload'
import UserPicker from '../UserPicker'

export const STANDARD_V2_TAB_IDS = ['v2_deployment', 'v2_gemba', 'v2_obiettivi']

export function buildStandardV2Tabs(isAdmin) {
  const tabs = [
    { id: 'setup', label: '1 · Ambito & Team' },
    { id: 'v2_deployment', label: '2 · Deployment perdite' },
    { id: 'v2_gemba', label: '3 · Gemba & ripristino' },
    { id: 'v2_obiettivi', label: '4 · Obiettivi' },
    { id: 'masterplan', label: '5 · Master Plan' },
    { id: 'lavagna', label: 'Lavagna & Allegati' },
  ]
  if (isAdmin) tabs.push({ id: 'valutazione', label: 'Valutazione' })
  tabs.push({ id: 'feed', label: 'Storico' })
  return tabs
}

const FONTI = [
  { id: 'stain', label: 'STAIN' },
  { id: 'waste_rework', label: 'Excel Waste & Rework' },
  { id: 'manuale', label: 'Inserimento manuale' },
  { id: 'highbyte', label: 'HighByte (prossimamente)', disabled: true },
]

const KPI_UNITS = ['%', 'nr', 'kg', '€', 'min', 'h']

const STAIN_TIPI = [
  { id: 'rework', label: 'Rework' },
  { id: 'scarto', label: 'Scarto' },
  { id: 'non_classificato', label: 'Altre causali' },
]

const GEMBA_CHECKS = [
  { key: 'base_sicurezza', label: 'Sicurezza: ripari, interblocchi, E-stop e accessi sono in ordine? Ci sono deroghe attive?' },
  { key: 'base_pulizia', label: 'Pulizia e contaminazione: area e macchina rispettano lo standard? Sono note le fonti di sporco e i punti difficili da pulire?' },
  { key: 'base_integrita', label: 'Serraggio e integrità meccanica: viti, staffe, sensori e connessioni sono in posizione e serrati? Ci sono usure o riparazioni provvisorie?' },
  { key: 'base_lubrificazione', label: 'Lubrificazione: punti, tipo, quantità e frequenza sono corretti? I punti sono accessibili e identificati?' },
  { key: 'base_regolazioni', label: 'Allineamento, regolazioni e set-point: ricette, parametri, posizioni, camme, sensori e visione rispettano il centerline documentato? Le modifiche sono tracciate?' },
  { key: 'base_condizioni_operative', label: 'Condizioni operative e di input: DOP e OPL sono aggiornati, chiari e applicati? Il personale è formato e certificato? Materiali e semilavorati sono a specifica? La manutenzione preventiva è in regola?' },
]

const AP_STEP_GEMBA = 'std_v2_gemba'

const CARL_STATI = [
  { id: 'da_inserire', label: 'Da inserire in CARL' },
  { id: 'inserito', label: 'Inserito in CARL' },
]

const uid = () => globalThis.crypto?.randomUUID?.() || `id_${Date.now()}_${Math.random().toString(16).slice(2)}`

const num = value => {
  if (value === '' || value === null || value === undefined) return null
  const parsed = Number(String(value).replace(',', '.'))
  return Number.isFinite(parsed) ? parsed : null
}

const fmt = value => (value === null || !Number.isFinite(value)
  ? '—'
  : new Intl.NumberFormat('it-IT', { maximumFractionDigits: 2 }).format(value))

const input = 'w-full min-w-0 border rounded-lg px-3 py-2 text-sm bg-white'
const label = 'block text-xs font-bold text-gray-600 uppercase mb-1'

function stepDati(kaizen, stepId) {
  return kaizen?.steps_data?.[stepId]?.dati || {}
}

function updateStep(setKaizen, stepId, patch) {
  setKaizen(prev => {
    const steps = prev.steps_data || {}
    const step = steps[stepId] || { stato: 'non_iniziato', dati: {}, note: '' }
    const current = step.dati || {}
    const dati = typeof patch === 'function' ? patch(current) : { ...current, ...patch }
    return {
      ...prev,
      steps_data: {
        ...steps,
        [stepId]: { ...step, stato: step.stato === 'non_iniziato' ? 'in_corso' : step.stato, dati },
      },
    }
  })
}

function StepCard({ title, subtitle, children }) {
  return (
    <section className="bg-white rounded-xl shadow p-4 sm:p-6 space-y-4 min-w-0">
      <div>
        <h3 className="bg-primary text-white text-center py-2 rounded-lg font-bold">{title}</h3>
        {subtitle && <p className="text-xs text-gray-500 text-center mt-2">{subtitle}</p>}
      </div>
      {children}
    </section>
  )
}

export default function StandardV2Steps({ activeTab, kaizen, setKaizen, kaizenId, locked = false }) {
  if (!kaizen?.standard_v2 || !STANDARD_V2_TAB_IDS.includes(activeTab)) return null
  if (activeTab === 'v2_deployment') return <DeploymentStep kaizen={kaizen} setKaizen={setKaizen} locked={locked} />
  if (activeTab === 'v2_gemba') return <GembaStep kaizen={kaizen} setKaizen={setKaizen} kaizenId={kaizenId} locked={locked} />
  return <ObiettiviStep kaizen={kaizen} setKaizen={setKaizen} />
}

function DeploymentStep({ kaizen, setKaizen, locked }) {
  const dati = stepDati(kaizen, 'deployment')
  const fonte = dati.fonte || 'manuale'
  const perdite = Array.isArray(dati.perdite) ? dati.perdite : []
  const selezionate = Array.isArray(dati.selezionate) ? dati.selezionate : []
  const set = patch => updateStep(setKaizen, 'deployment', patch)
  const total = perdite.reduce((sum, item) => sum + (num(item.value) || 0), 0)
  const sorted = [...perdite].sort((a, b) => (num(b.value) || 0) - (num(a.value) || 0))
  const unita = [...new Set(perdite.map(item => item.unit).filter(Boolean))]
  const unitaComune = unita.length === 1 ? unita[0] : ''

  const sostituisci = (items, extra = {}) => {
    if (perdite.length && !confirm(`Sostituire le ${perdite.length} perdite attuali con quelle caricate?`)) return
    set(current => ({ ...current, ...extra, perdite: items, selezionate: [] }))
  }
  const toggle = id => set(current => {
    const attuali = Array.isArray(current.selezionate) ? current.selezionate : []
    return { ...current, selezionate: attuali.includes(id) ? attuali.filter(item => item !== id) : [...attuali, id] }
  })
  const rimuovi = id => set(current => ({
    ...current,
    perdite: (current.perdite || []).filter(item => item.id !== id),
    selezionate: (current.selezionate || []).filter(item => item !== id),
  }))

  return (
    <StepCard title="2 · DEPLOYMENT DELLE PERDITE" subtitle="Scegli la fonte, genera il Pareto e seleziona le perdite da attaccare">
      <div className="max-w-sm">
        <label className={label} htmlFor="std-v2-fonte">Fonte dati</label>
        <select
          id="std-v2-fonte"
          value={fonte}
          disabled={locked}
          onChange={event => set({ fonte: event.target.value })}
          className={input}
        >
          {FONTI.map(item => (
            <option key={item.id} value={item.id} disabled={item.disabled}>{item.label}</option>
          ))}
        </select>
      </div>

      {fonte === 'stain' && (
        <StainLoader meta={dati.stain} locked={locked} onLoad={(items, meta) => sostituisci(items, { stain: meta })} />
      )}
      {fonte === 'waste_rework' && (
        <WasteReworkPareto
          items={perdite}
          config={dati.waste_config}
          onApply={items => set(current => ({
            ...current,
            perdite: items.map(item => ({ ...item, unit: 'kg', fonte: 'waste_rework' })),
            selezionate: [],
          }))}
          onConfigChange={config => set({ waste_config: config })}
        />
      )}
      {fonte === 'manuale' && !locked && (
        <ManualLossForm onAdd={row => set(current => ({ ...current, perdite: [...(current.perdite || []), row] }))} />
      )}

      {perdite.length === 0 ? (
        <div className="bg-gray-50 rounded-lg p-8 text-center text-sm text-gray-400">
          Nessuna perdita: carica i dati dalla fonte scelta oppure inseriscili a mano.
        </div>
      ) : (
        <>
          <ParetoChart
            losses={sorted.map(item => ({ id: item.id, label: item.label, value: num(item.value) || 0 }))}
            title="Pareto delle perdite"
            subtitle="Deployment - Standard Kaizen"
            targetPercent={80}
            unit={unitaComune}
          />
          <div className="overflow-x-auto rounded-lg border">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 text-xs uppercase text-gray-500">
                <tr>
                  <th className="px-3 py-2 text-left w-28">Da attaccare</th>
                  <th className="px-3 py-2 text-left">Perdita</th>
                  <th className="px-3 py-2 text-right">Valore</th>
                  <th className="px-3 py-2 text-right">% sul totale</th>
                  <th className="px-3 py-2 text-left">Fonte</th>
                  <th className="px-3 py-2 w-10"><span className="sr-only">Rimuovi</span></th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {sorted.map(item => {
                  const valore = num(item.value) || 0
                  const scelta = selezionate.includes(item.id)
                  return (
                    <tr key={item.id} className={scelta ? 'bg-emerald-50/60' : 'hover:bg-gray-50'}>
                      <td className="px-3 py-2">
                        <input
                          type="checkbox"
                          checked={scelta}
                          disabled={locked}
                          aria-label={`Attacca ${item.label}`}
                          onChange={() => toggle(item.id)}
                          className="w-4 h-4"
                        />
                      </td>
                      <td className={`px-3 py-2 ${scelta ? 'font-semibold' : ''}`}>{item.label}</td>
                      <td className="px-3 py-2 text-right tabular-nums">{fmt(valore)}{item.unit ? ` ${item.unit}` : ''}</td>
                      <td className="px-3 py-2 text-right tabular-nums text-gray-500">{total > 0 ? `${fmt(valore / total * 100)}%` : '—'}</td>
                      <td className="px-3 py-2 text-xs text-gray-500">{FONTI.find(f => f.id === item.fonte)?.label || 'Manuale'}</td>
                      <td className="px-3 py-2 text-right">
                        {!locked && (
                          <button type="button" onClick={() => rimuovi(item.id)} aria-label={`Rimuovi ${item.label}`} className="p-1 rounded text-red-500 hover:bg-red-50">
                            <X size={14} />
                          </button>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-gray-600">
            {selezionate.length === 0
              ? 'Seleziona almeno una perdita da attaccare: per ognuna verrà creata una riga negli Obiettivi.'
              : `${selezionate.length} ${selezionate.length === 1 ? 'perdita selezionata' : 'perdite selezionate'}: compaiono nello step Obiettivi.`}
          </p>
        </>
      )}
    </StepCard>
  )
}

function StainLoader({ meta, onLoad, locked }) {
  const [linee, setLinee] = useState([])
  const [form, setForm] = useState(() => ({
    dal: meta?.dal || '',
    al: meta?.al || '',
    linea: meta?.linea || '',
    tipi: Array.isArray(meta?.tipi) && meta.tipi.length ? meta.tipi : STAIN_TIPI.map(item => item.id),
  }))
  const [busy, setBusy] = useState(false)
  const [errore, setErrore] = useState('')

  useEffect(() => {
    let attivo = true
    api.get('/stain/linee')
      .then(res => { if (attivo) setLinee(res.data || []) })
      .catch(err => { if (attivo) setErrore(err.response?.data?.detail || 'Impossibile caricare le linee STAIN') })
    return () => { attivo = false }
  }, [])

  const carica = async () => {
    if (!form.dal || !form.al || !form.linea) { setErrore('Seleziona periodo e linea STAIN'); return }
    if (form.dal > form.al) { setErrore('Il periodo finale precede quello iniziale'); return }
    if (!form.tipi.length) { setErrore('Seleziona almeno un tipo di perdita'); return }
    setBusy(true)
    setErrore('')
    try {
      const res = await api.get('/stain/scarti', {
        params: { dal: form.dal, al: form.al, linea: form.linea, tipi: [...form.tipi].sort().join(',') },
        timeout: 180000,
      })
      const adesso = Date.now()
      const items = (res.data?.pareto || []).map((row, index) => ({
        id: `stain_${adesso}_${index}`,
        label: [row.codice, row.causale].filter(Boolean).join(' - ') || 'Senza causale',
        value: Number(row.kg) || 0,
        unit: 'kg',
        fonte: 'stain',
      }))
      if (!items.length) { setErrore('Nessuno scarto trovato in STAIN per periodo e linea scelti'); return }
      onLoad(items, { ...form, totale_kg: res.data?.totale_kg ?? null, caricato_il: new Date().toISOString() })
    } catch (err) {
      setErrore(err.response?.data?.detail || (err.code === 'ECONNABORTED' ? 'Tempo scaduto: riduci il periodo e riprova' : 'Caricamento STAIN non riuscito'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="rounded-lg border bg-gray-50 p-3 space-y-3">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label className={label} htmlFor="std-v2-stain-dal">Periodo da</label>
          <input id="std-v2-stain-dal" type="date" value={form.dal} disabled={locked || busy} onChange={event => setForm({ ...form, dal: event.target.value })} className={input} />
        </div>
        <div>
          <label className={label} htmlFor="std-v2-stain-al">Periodo a</label>
          <input id="std-v2-stain-al" type="date" value={form.al} disabled={locked || busy} onChange={event => setForm({ ...form, al: event.target.value })} className={input} />
        </div>
        <div>
          <label className={label} htmlFor="std-v2-stain-linea">Linea STAIN</label>
          <select id="std-v2-stain-linea" value={form.linea} disabled={locked || busy} onChange={event => setForm({ ...form, linea: event.target.value })} className={input}>
            <option value="">Seleziona linea</option>
            {form.linea && !linee.some(row => row.valore === form.linea) && <option value={form.linea}>{form.linea}</option>}
            {linee.map(row => (
              <option key={`${row.reparto}-${row.valore}`} value={row.valore}>{row.nome} / {row.reparto}</option>
            ))}
          </select>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        {STAIN_TIPI.map(item => (
          <label key={item.id} className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              disabled={locked || busy}
              checked={form.tipi.includes(item.id)}
              onChange={event => setForm({
                ...form,
                tipi: event.target.checked ? [...form.tipi, item.id] : form.tipi.filter(tipo => tipo !== item.id),
              })}
            />
            {item.label}
          </label>
        ))}
        <button
          type="button"
          onClick={carica}
          disabled={locked || busy}
          className="ml-auto rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-light disabled:opacity-50"
        >
          {busy ? 'Caricamento...' : 'Carica da STAIN'}
        </button>
      </div>
      {meta?.caricato_il && (
        <p className="text-xs text-gray-500">
          Ultimo caricamento: {new Date(meta.caricato_il).toLocaleString('it-IT')} · linea {meta.linea} · dal {meta.dal} al {meta.al}
        </p>
      )}
      {errore && <p role="alert" className="text-sm text-red-700">{errore}</p>}
    </div>
  )
}

function ManualLossForm({ onAdd }) {
  const [nome, setNome] = useState('')
  const [valore, setValore] = useState('')
  const [unit, setUnit] = useState('kg')
  const [errore, setErrore] = useState('')

  const aggiungi = () => {
    const n = num(valore)
    if (!nome.trim()) { setErrore('Indica la perdita'); return }
    if (n === null || n < 0) { setErrore('Indica un valore non negativo'); return }
    onAdd({ id: uid(), label: nome.trim(), value: n, unit, fonte: 'manuale' })
    setNome('')
    setValore('')
    setErrore('')
  }
  const invio = event => {
    if (event.key !== 'Enter') return
    event.preventDefault()
    aggiungi()
  }

  return (
    <div className="space-y-1">
      <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_8rem_6rem_auto] gap-2">
        <input value={nome} onChange={event => setNome(event.target.value)} onKeyDown={invio} placeholder="Perdita (es. Start-up, Cambio formato...)" aria-label="Perdita" className={input} />
        <input type="number" min="0" step="any" value={valore} onChange={event => setValore(event.target.value)} onKeyDown={invio} placeholder="Valore" aria-label="Valore" className={input} />
        <select value={unit} onChange={event => setUnit(event.target.value)} aria-label="Unità" className={input}>
          {KPI_UNITS.map(item => <option key={item} value={item}>{item}</option>)}
        </select>
        <button type="button" onClick={aggiungi} className="flex items-center justify-center gap-1 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-light">
          <Plus size={16} /> Aggiungi
        </button>
      </div>
      {errore && <p role="alert" className="text-xs text-red-700">{errore}</p>}
    </div>
  )
}

function ObiettiviStep({ kaizen, setKaizen }) {
  const deployment = stepDati(kaizen, 'deployment')
  const selezionate = Array.isArray(deployment.selezionate) ? deployment.selezionate : []
  const perdite = (Array.isArray(deployment.perdite) ? deployment.perdite : []).filter(item => selezionate.includes(item.id))
  const salvate = stepDati(kaizen, 'obiettivi').righe
  const righeSalvate = Array.isArray(salvate) ? salvate : []
  const righe = perdite.map(perdita => {
    const salvata = righeSalvate.find(row => row.perdita_id === perdita.id)
    return {
      perdita_id: perdita.id,
      perdita: perdita.label,
      kpi: salvata?.kpi ?? (KPI_UNITS.includes(perdita.unit) ? perdita.unit : ''),
      start: salvata?.start ?? (perdita.value ?? ''),
      target: salvata?.target ?? '',
    }
  })
  const aggiorna = (perditaId, patch) => updateStep(setKaizen, 'obiettivi', current => ({
    ...current,
    righe: righe.map(row => (row.perdita_id === perditaId ? { ...row, ...patch } : row)),
  }))

  return (
    <StepCard title="4 · OBIETTIVI DEL PROGETTO" subtitle="Una riga per ogni perdita selezionata nel Deployment">
      {righe.length === 0 ? (
        <div className="bg-gray-50 rounded-lg p-8 text-center text-sm text-gray-400">
          Seleziona nel Deployment le perdite da attaccare: per ognuna comparirà una riga.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border">
          <table className="w-full text-sm min-w-[640px]">
            <thead className="bg-gray-50 text-xs uppercase text-gray-500">
              <tr>
                <th className="px-3 py-2 text-left">Perdita</th>
                <th className="px-3 py-2 text-left w-28">KPI</th>
                <th className="px-3 py-2 text-left w-32">Start</th>
                <th className="px-3 py-2 text-left w-32">Target</th>
                <th className="px-3 py-2 text-right w-28">Variazione</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {righe.map(row => {
                const start = num(row.start)
                const target = num(row.target)
                const variazione = start !== null && target !== null && start !== 0 ? (target - start) / Math.abs(start) * 100 : null
                return (
                  <tr key={row.perdita_id}>
                    <td className="px-3 py-2 font-medium">{row.perdita}</td>
                    <td className="px-3 py-2">
                      <select value={row.kpi} onChange={event => aggiorna(row.perdita_id, { kpi: event.target.value })} aria-label={`KPI ${row.perdita}`} className={input}>
                        <option value="">Seleziona</option>
                        {KPI_UNITS.map(item => <option key={item} value={item}>{item}</option>)}
                      </select>
                    </td>
                    <td className="px-3 py-2">
                      <input type="number" step="any" value={row.start} onChange={event => aggiorna(row.perdita_id, { start: event.target.value })} aria-label={`Start ${row.perdita}`} className={input} />
                    </td>
                    <td className="px-3 py-2">
                      <input type="number" step="any" value={row.target} onChange={event => aggiorna(row.perdita_id, { target: event.target.value })} aria-label={`Target ${row.perdita}`} className={input} />
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums text-gray-600">
                      {variazione === null ? '—' : `${variazione > 0 ? '+' : ''}${fmt(variazione)}%`}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </StepCard>
  )
}

function GembaStep({ kaizen, setKaizen, kaizenId, locked }) {
  const dati = stepDati(kaizen, 'gemba')
  const piano = dati.piano || {}
  const checklist = dati.checklist || {}
  const carl = dati.carl || {}
  const set = patch => updateStep(setKaizen, 'gemba', patch)
  const setPiano = patch => set(current => ({ ...current, piano: { ...(current.piano || {}), ...patch } }))
  const setCheck = (key, patch) => set(current => {
    const attuale = current.checklist || {}
    return { ...current, checklist: { ...attuale, [key]: { ...(attuale[key] || {}), ...patch } } }
  })
  const setCarl = (apId, stato) => set(current => ({ ...current, carl: { ...(current.carl || {}), [apId]: stato } }))

  return (
    <div className="space-y-6">
      <StepCard title="3 · GEMBA" subtitle="Osserva sul campo le condizioni di base della macchina">
        <div className="border-l-4 border-blue-500 bg-blue-50 rounded-r-lg px-4 py-3">
          <h4 className="font-bold text-sm text-blue-900">Preparazione</h4>
          <p className="text-xs text-blue-700 mt-1">Definisci lo scopo, la data, il turno e i partecipanti al Gemba.</p>
        </div>
        <div>
          <label className={label} htmlFor="std-v2-gemba-scopo">Scopo del Gemba</label>
          <textarea id="std-v2-gemba-scopo" value={piano.purpose || ''} onChange={event => setPiano({ purpose: event.target.value })} rows={2} placeholder="Cosa vado a osservare e perché (fenomeno, area, condizione)" className={input} />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <span className={label}>Data e turno</span>
            <div className="flex gap-2">
              <input type="date" value={piano.schedule_data || ''} onChange={event => setPiano({ schedule_data: event.target.value })} aria-label="Data del Gemba" className={`${input} flex-1`} />
              <input value={piano.schedule_turno || ''} onChange={event => setPiano({ schedule_turno: event.target.value })} placeholder="Turno" aria-label="Turno" className={`${input} w-28`} />
            </div>
          </div>
          <div>
            <span className={label}>Partecipanti</span>
            <UserPicker
              value={(piano.roles_ids || []).map((id, index) => ({ id, name: piano.roles_nomi?.[index] || '' }))}
              onChange={selected => setPiano({ roles_ids: selected.map(item => item.id), roles_nomi: selected.map(item => item.name) })}
              mode="multi"
              placeholder="Chi partecipa al gemba..."
            />
          </div>
        </div>

        <div className="border-l-4 border-orange-500 bg-orange-50 rounded-r-lg px-4 py-3">
          <h4 className="font-bold text-sm text-orange-900">Checklist Gemba - Condizioni di base</h4>
          <p className="text-xs text-orange-700 mt-1">Verifica il processo sul campo e documenta le evidenze osservate.</p>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-x-6 gap-y-3">
          {GEMBA_CHECKS.map(item => (
            <div key={item.key} className="pb-3 border-b">
              <p className="text-sm font-medium mb-1">{item.label}</p>
              <div className="flex gap-2 mb-1" role="group" aria-label={item.label}>
                {['Si', 'No', 'N/A'].map(valore => (
                  <button
                    key={valore}
                    type="button"
                    aria-pressed={checklist[item.key]?.valore === valore}
                    onClick={() => setCheck(item.key, { valore })}
                    className={`px-3 py-1 rounded text-xs font-medium border ${checklist[item.key]?.valore === valore ? 'bg-primary text-white' : 'bg-white text-gray-600'}`}
                  >
                    {valore}
                  </button>
                ))}
              </div>
              <input
                placeholder="Osservazioni"
                aria-label={`Osservazioni: ${item.label}`}
                value={checklist[item.key]?.osservazioni || ''}
                onChange={event => setCheck(item.key, { osservazioni: event.target.value })}
                className="w-full border rounded px-2 py-1 text-xs"
              />
            </div>
          ))}
        </div>

        <div className="border-l-4 border-green-500 bg-green-50 rounded-r-lg px-4 py-3">
          <h4 className="font-bold text-sm text-green-900">Conclusioni</h4>
          <p className="text-xs text-green-700 mt-1">Riepiloga le osservazioni, le anomalie e le evidenze raccolte.</p>
        </div>
        <textarea
          value={dati.osservazioni || ''}
          onChange={event => set({ osservazioni: event.target.value })}
          rows={3}
          aria-label="Osservazioni e conclusioni del Gemba"
          placeholder="Riepiloga ciò che è stato osservato, le anomalie rilevate e le conclusioni del team"
          className={input}
        />
        <ImageUpload images={dati.immagini || []} onChange={immagini => set({ immagini })} label="Evidenze dal campo" maxImages={20} />
      </StepCard>

      <StepCard title="RIPRISTINO DELLE CONDIZIONI DI BASE" subtitle="Un Action Plan per ogni anomalia da ripristinare, con lo stato di inserimento in CARL">
        <RipristinoActionPlans kaizen={kaizen} kaizenId={kaizenId} carl={carl} onCarl={setCarl} locked={locked} />
      </StepCard>
    </div>
  )
}

function RipristinoActionPlans({ kaizen, kaizenId, carl, onCarl, locked }) {
  const [plans, setPlans] = useState([])
  const [loading, setLoading] = useState(true)
  const [errore, setErrore] = useState('')
  const [form, setForm] = useState(null)

  const load = async () => {
    setLoading(true)
    try {
      const res = await api.get(`/kaizens/${kaizenId}/action-plans`)
      setPlans((res.data || []).filter(plan => plan.gant_step_id === AP_STEP_GEMBA))
      setErrore('')
    } catch (err) {
      setErrore(err.response?.data?.detail || 'Impossibile caricare gli Action Plan')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [kaizenId])

  const formatDate = value => {
    if (!value) return '—'
    const date = new Date(value)
    return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleDateString('it-IT')
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-gray-600">
          {loading ? 'Caricamento...' : `${plans.length} Action Plan di ripristino`}
        </p>
        {!locked && (
          <button type="button" onClick={() => setForm({ plan: null })} className="flex items-center gap-1 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-light">
            <Plus size={16} /> Nuovo Action Plan
          </button>
        )}
      </div>
      {errore && <p role="alert" className="text-sm text-red-700">{errore}</p>}
      {!loading && plans.length === 0 ? (
        <div className="bg-gray-50 rounded-lg p-6 text-center text-sm text-gray-400">Nessun Action Plan di ripristino.</div>
      ) : (
        <div className="overflow-x-auto rounded-lg border">
          <table className="w-full text-sm min-w-[720px]">
            <thead className="bg-gray-50 text-xs uppercase text-gray-500">
              <tr>
                <th className="px-3 py-2 text-left w-24">#</th>
                <th className="px-3 py-2 text-left">Titolo</th>
                <th className="px-3 py-2 text-left">Responsabile</th>
                <th className="px-3 py-2 text-left w-28">Scadenza</th>
                <th className="px-3 py-2 text-left w-28">Stato</th>
                <th className="px-3 py-2 text-left w-48">CARL</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {plans.map(plan => (
                <tr key={plan._id} onClick={() => !locked && setForm({ plan })} className={locked ? '' : 'cursor-pointer hover:bg-gray-50'}>
                  <td className="px-3 py-2 font-mono text-xs text-gray-500">{plan.numero}</td>
                  <td className="px-3 py-2 font-medium">{plan.titolo}</td>
                  <td className="px-3 py-2 text-gray-600">{plan.responsabile || '—'}</td>
                  <td className="px-3 py-2 text-gray-600">{formatDate(plan.data_scadenza)}</td>
                  <td className="px-3 py-2 text-gray-600">{plan.stato || '—'}</td>
                  <td className="px-3 py-2" onClick={event => event.stopPropagation()}>
                    <select
                      value={carl[plan._id] || 'da_inserire'}
                      disabled={locked}
                      onChange={event => onCarl(plan._id, event.target.value)}
                      aria-label={`Stato CARL ${plan.numero || ''}`}
                      className={`w-full rounded-lg border px-2 py-1.5 text-xs ${(carl[plan._id] || 'da_inserire') === 'inserito' ? 'border-green-300 bg-green-50 text-green-800' : 'border-amber-300 bg-amber-50 text-amber-800'}`}
                    >
                      {CARL_STATI.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {form && (
        <ActionPlanFormShared
          plan={form.plan}
          prefilledKaizen={form.plan ? null : { kaizen_id: kaizenId, kaizen_numero: kaizen.numero }}
          prefilledParent={form.plan ? null : {
            reparto: kaizen.reparto || '',
            linea: kaizen.linea || '',
            macchina: kaizen.macchina || '',
            gant_step_id: AP_STEP_GEMBA,
          }}
          onClose={() => setForm(null)}
          onSaved={() => {
            setForm(null)
            load()
          }}
        />
      )}
    </div>
  )
}
