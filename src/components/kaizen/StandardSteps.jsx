import { useEffect, useState } from 'react'
import { Plus, X } from 'lucide-react'
import api from '../../services/api'
import ParetoChart from '../pillar/ParetoChart'
import WasteReworkPareto from './WasteReworkPareto'
import StainPareto from './StainPareto'
import { formatKg } from '../deployment/deploymentPivotUtils'
import { DRIVER_TIPI, calcolaRiga, messaggiVolumi, numero, totaleBeneficio, usaDriver, valoreEffettivo } from './costiBeneficiUtils'
import ActionPlanFormShared from '../ActionPlanFormShared'
import ImageUpload from '../ImageUpload'
import GembaChecklist, { useGembaChecklist, CHECKLIST_GEMBA_STANDARD } from './GembaChecklist'
import UserPicker from '../UserPicker'
import ProblemDefinition from './ProblemDefinition'
import IshikawaDiagram from './IshikawaDiagram'
import FiveWhysFlowChart from './FiveWhysFlowChart'
import TrainingPlan from './TrainingPlan'
import OplImportModal from '../opl/OplImportModal'
import SopImportModal from '../opl/SopImportModal'
import { OplChoiceModal, PreviewModal } from '../../pages/DocumentiPage'

export const STANDARD_TAB_IDS = ['std_deployment', 'std_gemba', 'std_obiettivi', 'std_rca', 'std_risultati', 'std_standardizzazione', 'std_espansione']

export function buildStandardTabs(isAdmin) {
  const tabs = [
    { id: 'setup', label: '1 · Ambito & Team' },
    { id: 'std_deployment', label: '2 · Deployment perdite' },
    { id: 'std_gemba', label: '3 · Gemba & ripristino' },
    { id: 'std_obiettivi', label: '4 · Obiettivi' },
    { id: 'masterplan', label: '5 · Master Plan' },
    { id: 'std_rca', label: '6 · RCA' },
    { id: 'std_risultati', label: '7 · Risultati e benefici' },
    { id: 'std_standardizzazione', label: '8 · Standardizzazione & training' },
    { id: 'std_espansione', label: '9 · Espansione' },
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

const AP_STEP_GEMBA = 'std_v2_gemba'

const uid = () => globalThis.crypto?.randomUUID?.() || `id_${Date.now()}_${Math.random().toString(16).slice(2)}`

const num = value => {
  if (value === '' || value === null || value === undefined) return null
  const parsed = Number(String(value).replace(',', '.'))
  return Number.isFinite(parsed) ? parsed : null
}

const fmt = value => (value === null || !Number.isFinite(value)
  ? '—'
  : new Intl.NumberFormat('it-IT', { maximumFractionDigits: 2, useGrouping: 'always' }).format(value))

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

const CARL_TIPI = [
  { id: 'cartellino', label: 'TAG' },
  { id: 'sug', label: 'SUG' },
  { id: 'sug_minipillar', label: 'SUG - Minipillar' },
]

const CARL_PRIORITA = [
  { id: 'bassa', label: 'Bassa' },
  { id: 'media', label: 'Media' },
  { id: 'alta', label: 'Alta' },
  { id: 'urgente', label: 'Urgente' },
]

const CARL_BADGE = {
  REQUEST: 'bg-amber-100 text-amber-800',
  AWAITINGREAL: 'bg-blue-100 text-blue-800',
  FINISHED: 'bg-green-100 text-green-800',
  CLOSED: 'bg-gray-200 text-gray-700',
  DENIED: 'bg-red-100 text-red-700',
}

function stessoNome(a, b) {
  const norm = value => String(value || '').trim().toLowerCase().replace(/\s+/g, ' ').replace(/\b0+(\d)/g, '$1')
  return Boolean(norm(a)) && norm(a) === norm(b)
}

function macchineLinea(linea) {
  const trovate = []
  const visita = node => {
    if (!node || typeof node !== 'object') return
    ;(Array.isArray(node.macchine) ? node.macchine : []).forEach(macchina => {
      if (macchina?.nome && macchina.attivo !== false) trovate.push({ nome: macchina.nome, carl_code: String(macchina.carl_code || '').trim().toUpperCase() })
    })
    ;['aree', 'areas', 'children', 'figli'].forEach(key => (Array.isArray(node[key]) ? node[key] : []).forEach(child => {
      if (child?.attivo !== false) visita(child)
    }))
  }
  visita(linea)
  return trovate
}

function useCarlAnagrafica(kaizen) {
  const [dati, setDati] = useState({ linea: '', macchine: [], destinatari: {} })
  useEffect(() => {
    let attivo = true
    Promise.allSettled([api.get('/reparti/'), api.get('/carl/destinatari')]).then(([repartiRes, destRes]) => {
      if (!attivo) return
      const reparti = repartiRes.status === 'fulfilled' && Array.isArray(repartiRes.value.data) ? repartiRes.value.data : []
      const cerca = pool => pool.flatMap(item => (Array.isArray(item.linee) ? item.linee : [])).find(item => stessoNome(item.nome, kaizen?.linea))
      const linea = cerca(reparti.filter(item => stessoNome(item.nome, kaizen?.reparto))) || cerca(reparti)
      setDati({
        linea: String(linea?.carl_code || '').trim().toUpperCase(),
        macchine: macchineLinea(linea),
        destinatari: destRes.status === 'fulfilled' ? destRes.value.data || {} : {},
      })
    })
    return () => { attivo = false }
  }, [kaizen?.reparto, kaizen?.linea])
  return dati
}

function CarlCell({ plan, legacy, locked, onSend, onOpen }) {
  const carl = plan.carl
  if (carl?.id) {
    return (
      <div className="flex flex-wrap items-center gap-1.5">
        <button type="button" onClick={() => onOpen(carl)} className="font-mono text-xs font-semibold text-primary hover:underline">{carl.codice || 'Apri'}</button>
        <span className={`rounded px-1.5 py-0.5 text-xs ${CARL_BADGE[carl.stato] || 'bg-gray-100 text-gray-700'}`}>{carl.stato_label || carl.stato || '—'}</span>
      </div>
    )
  }
  if (plan.carl_invio) {
    return <span className="text-xs text-amber-800">{plan.carl_invio.stato === 'da_verificare' ? 'Esito da verificare in CARL' : 'Invio in corso'}</span>
  }
  if (legacy === 'inserito') return <span className="text-xs text-green-800">Inserito in CARL</span>
  if (locked) return <span className="text-xs text-gray-400">—</span>
  return (
    <button type="button" onClick={() => onSend(plan)} className="rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-white hover:bg-primary-light">
      Invia a CARL
    </button>
  )
}

function CarlSendModal({ plan, kaizen, anagrafica, onClose, onSent }) {
  const [form, setForm] = useState(() => ({
    origine: 'cartellino',
    priorita: 'media',
    titolo: plan.titolo || '',
    descrizione: plan.descrizione || '',
    proposta: '',
    macchina: anagrafica.macchine.some(item => stessoNome(item.nome, plan.macchina || kaizen.macchina)) ? (anagrafica.macchine.find(item => stessoNome(item.nome, plan.macchina || kaizen.macchina))?.nome || '') : '',
  }))
  const [busy, setBusy] = useState(false)
  const [errore, setErrore] = useState('')
  const set = patch => setForm(current => ({ ...current, ...patch }))
  const isSug = form.origine !== 'cartellino'
  const destinatario = anagrafica.destinatari?.[form.origine] || ''
  const macchina = anagrafica.macchine.find(item => item.nome === form.macchina)
  const invia = async event => {
    event.preventDefault()
    if (busy) return
    if (!form.titolo.trim()) { setErrore('Inserisci il titolo'); return }
    if (isSug && !form.proposta.trim()) { setErrore('Inserisci il miglioramento proposto'); return }
    const tipo = CARL_TIPI.find(item => item.id === form.origine)?.label || ''
    if (!window.confirm(`Creare un ${tipo} reale in CARL${destinatario ? `, destinato a ${destinatario}` : ''}? Le foto non saranno inviate.`)) return
    setBusy(true)
    setErrore('')
    try {
      const res = await api.post('/carl/cartellini', {
        titolo: form.titolo.trim().slice(0, 300),
        descrizione: form.descrizione.trim(),
        priorita: form.priorita,
        origine: form.origine,
        proposta: isSug ? form.proposta.trim() : '',
        macchina_carl: macchina?.carl_code || '',
        linea_carl: anagrafica.linea,
        riferimento: `${kaizen.numero || ''} / ${plan.numero || ''}`.trim(),
        action_plan_id: plan._id,
      })
      onSent(res.data)
    } catch (err) {
      const detail = err.response?.data?.detail
      setErrore(typeof detail === 'string' ? detail : 'Invio a CARL non riuscito')
      if (err.response?.status === 409 || err.response?.status === 502) onSent(null)
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div role="dialog" aria-modal="true" aria-label="Invia a CARL" className="w-full max-w-xl rounded-xl bg-white shadow-xl">
        <div className="flex items-center justify-between rounded-t-xl bg-primary px-5 py-3 text-white">
          <h2 className="font-semibold">Invia a CARL · {plan.numero}</h2>
          <button type="button" disabled={busy} aria-label="Chiudi" onClick={onClose} className="rounded p-1 hover:bg-white/10"><X size={18} /></button>
        </div>
        <form onSubmit={invia} className="max-h-[80vh] space-y-3 overflow-y-auto p-5">
          {errore && <p role="alert" className="text-sm text-red-700">{errore}</p>}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className={label} htmlFor="carl-tipo">Tipo</label>
              <select id="carl-tipo" value={form.origine} onChange={event => set({ origine: event.target.value })} className={input}>
                {CARL_TIPI.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
              </select>
            </div>
            <div>
              <label className={label} htmlFor="carl-priorita">Priorità</label>
              <select id="carl-priorita" value={form.priorita} onChange={event => set({ priorita: event.target.value })} className={input}>
                {CARL_PRIORITA.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
              </select>
            </div>
          </div>
          <div>
            <label className={label} htmlFor="carl-titolo">Titolo</label>
            <input id="carl-titolo" required maxLength={300} value={form.titolo} onChange={event => set({ titolo: event.target.value })} className={input} />
          </div>
          <div>
            <label className={label} htmlFor="carl-descrizione">Descrizione</label>
            <textarea id="carl-descrizione" rows={3} maxLength={3500} value={form.descrizione} onChange={event => set({ descrizione: event.target.value })} className={input} />
          </div>
          {isSug && (
            <div>
              <label className={label} htmlFor="carl-proposta">Miglioramento proposto</label>
              <textarea id="carl-proposta" rows={3} maxLength={4000} value={form.proposta} onChange={event => set({ proposta: event.target.value })} className={input} />
            </div>
          )}
          <div>
            <label className={label} htmlFor="carl-macchina">Macchina</label>
            <select id="carl-macchina" value={form.macchina} onChange={event => set({ macchina: event.target.value })} className={input}>
              <option value="">{anagrafica.macchine.length ? 'Nessuna macchina' : 'Nessuna macchina in anagrafica'}</option>
              {anagrafica.macchine.map(item => <option key={item.nome} value={item.nome}>{item.nome}{item.carl_code ? ` · ${item.carl_code}` : ''}</option>)}
            </select>
          </div>
          <div className="text-xs text-gray-500">
            Linea CARL: {anagrafica.linea || '—'} · Destinatario: {destinatario || '—'}
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" disabled={busy} onClick={onClose} className="rounded-lg border px-4 py-2 text-sm hover:bg-gray-50">Annulla</button>
            <button type="submit" disabled={busy} className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-light disabled:opacity-50">
              {busy ? 'Invio...' : 'Conferma e invia'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

function CarlDetailModal({ carl, onClose }) {
  const [detail, setDetail] = useState(null)
  const [errore, setErrore] = useState('')
  useEffect(() => {
    let attivo = true
    api.get(`/carl/cartellini/${carl.id}`)
      .then(res => { if (attivo) setDetail(res.data) })
      .catch(err => { if (attivo) setErrore(err.response?.data?.detail || 'Lettura CARL non riuscita') })
    return () => { attivo = false }
  }, [carl.id])
  const giorno = value => {
    const date = value ? new Date(value) : null
    return date && !Number.isNaN(date.getTime()) ? date.toLocaleDateString('it-IT') : ''
  }
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div role="dialog" aria-modal="true" aria-label={`Cartellino ${carl.codice || ''}`} className="w-full max-w-lg rounded-xl bg-white shadow-2xl">
        <div className="flex items-center justify-between rounded-t-xl bg-primary px-5 py-3 text-white">
          <h2 className="font-semibold">{carl.codice}</h2>
          <button type="button" aria-label="Chiudi" onClick={onClose} className="rounded p-1 hover:bg-white/10"><X size={18} /></button>
        </div>
        <div className="max-h-[70vh] space-y-3 overflow-y-auto p-5 text-sm">
          {errore && <p role="alert" className="text-red-700">{errore}</p>}
          {!detail && !errore && <p className="text-gray-500">Caricamento...</p>}
          {detail && (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <span className={`rounded px-1.5 py-0.5 text-xs ${CARL_BADGE[detail.stato] || 'bg-gray-100 text-gray-700'}`}>{detail.stato_label}</span>
                <span className="text-xs text-gray-500">Aperto il {giorno(detail.data)}</span>
                {detail.ordine_lavoro && <span className="text-xs text-gray-500">· Ordine di lavoro creato</span>}
              </div>
              <div className="font-medium text-gray-800">{detail.descrizione}</div>
              {detail.testo && <p className="whitespace-pre-line text-gray-700">{detail.testo}</p>}
              <ol className="space-y-1.5">
                {(detail.storico || []).map((row, index) => (
                  <li key={index} className="flex gap-2">
                    <span className="w-24 shrink-0 text-xs text-gray-500">{giorno(row.data)}</span>
                    <span><span className="font-medium">{row.stato_label}</span>{row.commento && <span className="block text-xs text-gray-600">{row.commento}</span>}</span>
                  </li>
                ))}
              </ol>
            </>
          )}
        </div>
      </div>
    </div>
  )
}

function useCarlStati(plans) {
  const [stati, setStati] = useState({})
  const ids = plans.map(plan => plan.carl?.id).filter(Boolean).join('|')
  useEffect(() => {
    if (!ids) return
    let attivo = true
    api.post('/carl/stati', { ids: ids.split('|') })
      .then(res => { if (attivo) setStati(res.data?.items || {}) })
      .catch(() => {})
    return () => { attivo = false }
  }, [ids])
  return plans.map(plan => (plan.carl?.id && stati[plan.carl.id] ? { ...plan, carl: { ...plan.carl, ...stati[plan.carl.id] } } : plan))
}

function StepCard({ title, subtitle, children }) {
  return (
    <section className="lpw-card p-4 sm:p-6 space-y-4 min-w-0">
      <div>
        <h3 className="lpw-section-title">{title}</h3>
      </div>
      {children}
    </section>
  )
}

export default function StandardSteps({ activeTab, kaizen, setKaizen, kaizenId, locked = false, onPersist }) {
  if (!kaizen || !STANDARD_TAB_IDS.includes(activeTab)) return null
  const persist = async () => (onPersist ? onPersist() : true)
  if (activeTab === 'std_deployment') return <DeploymentStep kaizen={kaizen} setKaizen={setKaizen} locked={locked} />
  if (activeTab === 'std_gemba') return <GembaStep kaizen={kaizen} setKaizen={setKaizen} kaizenId={kaizenId} locked={locked} />
  if (activeTab === 'std_rca') return <RcaStep kaizen={kaizen} setKaizen={setKaizen} kaizenId={kaizenId} locked={locked} persist={persist} />
  if (activeTab === 'std_risultati') return <RisultatiStep kaizen={kaizen} setKaizen={setKaizen} locked={locked} />
  if (activeTab === 'std_standardizzazione') return <StandardizzazioneStep kaizen={kaizen} setKaizen={setKaizen} locked={locked} persist={persist} />
  if (activeTab === 'std_espansione') return <EspansioneStep kaizen={kaizen} setKaizen={setKaizen} locked={locked} persist={persist} />
  return <ObiettiviStep kaizen={kaizen} setKaizen={setKaizen} locked={locked} />
}

function DeploymentStep({ kaizen, setKaizen, locked }) {
  const dati = stepDati(kaizen, 'deployment')
  const fonte = dati.fonte || 'manuale'
  const periodo = dati.periodo || { dal: dati.stain?.dal || '', al: dati.stain?.al || '' }
  const perdite = Array.isArray(dati.perdite) ? dati.perdite : []
  const selezionate = Array.isArray(dati.selezionate) ? dati.selezionate : []
  const set = patch => updateStep(setKaizen, 'deployment', patch)
  const sorted = [...perdite].sort((a, b) => (num(b.value) || 0) - (num(a.value) || 0))
  const unita = [...new Set(perdite.map(item => item.unit).filter(Boolean))]
  const unitaComune = unita.length === 1 ? unita[0] : ''
  const perditeFonte = sorted.filter(item => (fonte === 'stain' ? item.fonte === 'stain' : item.fonte !== 'stain' && item.fonte !== 'waste_rework'))
  const totaleFonte = perditeFonte.reduce((sum, item) => sum + (num(item.value) || 0), 0)
  const sostituisciStain = (items, extra = {}) => {
    const attuali = perdite.filter(item => item.fonte === 'stain')
    if (attuali.length && !confirm(`Sostituire le ${attuali.length} perdite STAIN attuali con quelle caricate?`)) return false
    set(current => ({
      ...current,
      ...extra,
      perdite: [...(current.perdite || []).filter(item => item.fonte !== 'stain'), ...items],
      selezionate: [],
    }))
    return true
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
    <StepCard title="2 · Deployment delle perdite">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label className={label} htmlFor="std-periodo-dal">Periodo da</label>
          <input id="std-periodo-dal" type="date" value={periodo.dal || ''} disabled={locked} onChange={event => set(current => ({ ...current, periodo: { ...(current.periodo || {}), dal: event.target.value } }))} className={input} />
        </div>
        <div>
          <label className={label} htmlFor="std-periodo-al">Periodo a</label>
          <input id="std-periodo-al" type="date" value={periodo.al || ''} disabled={locked} onChange={event => set(current => ({ ...current, periodo: { ...(current.periodo || {}), al: event.target.value } }))} className={input} />
        </div>
      </div>
      {periodo.dal && periodo.al && periodo.dal > periodo.al && <p role="alert" className="text-sm text-red-700">Il periodo finale precede quello iniziale</p>}
      <div className="max-w-sm">
        <label className={label} htmlFor="std-fonte">Fonte dati</label>
        <select
          id="std-fonte"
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
      {fonte === 'waste_rework' && (
        <WasteReworkPareto
          config={dati.waste_config}
          onConfigChange={config => set({ waste_config: config })}
          locked={locked}
          periodo={periodo}
        />
      )}
      {fonte === 'stain' && (
        <StainPareto
          meta={dati.stain}
          config={dati.stain_pivot}
          onConfigChange={layout => set({ stain_pivot: layout })}
          salvate={perditeFonte}
          locked={locked}
          periodo={periodo}
          onLoad={(items, meta) => sostituisciStain(items, { stain: meta })}
        />
      )}
      {fonte === 'manuale' && !locked && (
        <ManualLossForm onAdd={row => set(current => ({ ...current, perdite: [...(current.perdite || []), row] }))} />
      )}
      {fonte === 'manuale' && (perditeFonte.length === 0 ? (
        <div className="bg-gray-50 rounded-lg p-8 text-center text-sm text-gray-400">
          Nessuna perdita: inseriscile a mano.
        </div>
      ) : (
        <>
          <ParetoChart
            losses={perditeFonte.map(item => ({ id: item.id, label: item.label, value: num(item.value) || 0 }))}
            title="Pareto delle perdite"
            subtitle="Inserimento manuale"
            unit={unitaComune}
            soloBarre
            formatValue={formatKg}
          />
          <div className="overflow-x-auto rounded-lg border">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 text-xs uppercase text-gray-500">
                <tr>
                  <th className="px-3 py-2 text-left w-24">Seleziona</th>
                  <th className="px-3 py-2 text-left">Perdita</th>
                  <th className="px-3 py-2 text-right">Valore</th>
                  <th className="px-3 py-2 text-right">% sul totale</th>
                  <th className="px-3 py-2 w-10"><span className="sr-only">Rimuovi</span></th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {perditeFonte.map(item => {
                  const valore = num(item.value) || 0
                  const scelta = selezionate.includes(item.id)
                  return (
                    <tr key={item.id} className={scelta ? 'bg-emerald-50/60' : 'hover:bg-gray-50'}>
                      <td className="px-3 py-2">
                        <input
                          type="checkbox"
                          checked={scelta}
                          disabled={locked}
                          aria-label={`Seleziona ${item.label}`}
                          onChange={() => toggle(item.id)}
                          className="w-4 h-4"
                        />
                      </td>
                      <td className={`px-3 py-2 ${scelta ? 'font-semibold' : ''}`}>{item.label}</td>
                      <td className="px-3 py-2 text-right tabular-nums">{fmt(valore)}{item.unit ? ` ${item.unit}` : ''}</td>
                      <td className="px-3 py-2 text-right tabular-nums text-gray-500">{totaleFonte > 0 ? `${fmt(valore / totaleFonte * 100)}%` : '—'}</td>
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
        </>
      ))}
    </StepCard>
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

function righeObiettivi(kaizen) {
  const salvate = stepDati(kaizen, 'obiettivi').righe
  return (Array.isArray(salvate) ? salvate : []).map(row => ({ ...row, id: row.id || row.perdita_id || uid() }))
}

function ObiettiviStep({ kaizen, setKaizen, locked }) {
  const righe = righeObiettivi(kaizen)

  const setRighe = fn => updateStep(setKaizen, 'obiettivi', current => {
    const attuali = (Array.isArray(current.righe) ? current.righe : []).map(row => ({ ...row, id: row.id || row.perdita_id || uid() }))
    return { ...current, righe: fn(attuali) }
  })

  const aggiorna = (id, patch) => setRighe(rows => rows.map(row => (row.id === id ? { ...row, ...patch } : row)))
  const aggiungi = () => setRighe(rows => [...rows, { id: uid(), perdita: '', kpi: '', start: '', target: '' }])
  const rimuovi = id => {
    if (!confirm('Rimuovere questa riga?')) return
    setRighe(rows => rows.filter(row => row.id !== id))
  }

  return (
    <StepCard title="4 · Obiettivi del progetto">
      {righe.length === 0 ? (
        <div className="bg-gray-50 rounded-lg p-8 text-center text-sm text-gray-400">
          Nessun obiettivo.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border">
          <table className="w-full text-sm min-w-[720px]">
            <thead className="bg-gray-50 text-xs uppercase text-gray-500">
              <tr>
                <th className="px-3 py-2 text-left">Perdita</th>
                <th className="px-3 py-2 text-left w-28">KPI</th>
                <th className="px-3 py-2 text-left w-32">Start</th>
                <th className="px-3 py-2 text-left w-32">Target</th>
                <th className="px-3 py-2 text-right w-28">Variazione</th>
                <th className="px-3 py-2 w-10"><span className="sr-only">Rimuovi</span></th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {righe.map(row => {
                const start = num(row.start)
                const target = num(row.target)
                const variazione = start !== null && target !== null && start !== 0 ? (target - start) / Math.abs(start) * 100 : null
                return (
                  <tr key={row.id}>
                    <td className="px-3 py-2">
                      <input value={row.perdita || ''} disabled={locked} onChange={event => aggiorna(row.id, { perdita: event.target.value })} placeholder="Perdita" aria-label="Perdita" className={input} />
                    </td>
                    <td className="px-3 py-2">
                      <select value={row.kpi || ''} disabled={locked} onChange={event => aggiorna(row.id, { kpi: event.target.value })} aria-label="KPI" className={input}>
                        <option value="">Seleziona</option>
                        {KPI_UNITS.map(item => <option key={item} value={item}>{item}</option>)}
                      </select>
                    </td>
                    <td className="px-3 py-2">
                      <input type="number" step="any" value={row.start ?? ''} disabled={locked} onChange={event => aggiorna(row.id, { start: event.target.value })} aria-label="Start" className={input} />
                    </td>
                    <td className="px-3 py-2">
                      <input type="number" step="any" value={row.target ?? ''} disabled={locked} onChange={event => aggiorna(row.id, { target: event.target.value })} aria-label="Target" className={input} />
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums text-gray-600">
                      {variazione === null ? '—' : `${variazione > 0 ? '+' : ''}${fmt(variazione)}%`}
                    </td>
                    <td className="px-3 py-2 text-right">
                      {!locked && (
                        <button type="button" onClick={() => rimuovi(row.id)} aria-label="Rimuovi riga" className="p-1 rounded text-red-500 hover:bg-red-50">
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
      )}
      {!locked && (
        <button type="button" onClick={aggiungi} className="flex items-center gap-1 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-light">
          <Plus size={16} /> Aggiungi riga
        </button>
      )}
    </StepCard>
  )
}

function GembaStep({ kaizen, setKaizen, kaizenId, locked }) {
  const dati = stepDati(kaizen, 'gemba')
  const piano = dati.piano || {}
  const checklist = dati.checklist || {}
  const checklistItems = useGembaChecklist('checklist_gemba_standard', CHECKLIST_GEMBA_STANDARD)
  const carl = dati.carl || {}
  const set = patch => updateStep(setKaizen, 'gemba', patch)
  const setPiano = patch => set(current => ({ ...current, piano: { ...(current.piano || {}), ...patch } }))
  const setCheck = (key, patch) => set(current => {
    const attuale = current.checklist || {}
    return { ...current, checklist: { ...attuale, [key]: { ...(attuale[key] || {}), ...patch } } }
  })
  return (
    <div className="space-y-6">
      <StepCard title="3 · Gemba">
        <div>
          <label className={label} htmlFor="std-gemba-scopo">Scopo del Gemba</label>
          <textarea id="std-gemba-scopo" value={piano.purpose || ''} onChange={event => setPiano({ purpose: event.target.value })} rows={2} className={input} />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className={label} htmlFor="std-gemba-data">Data</label>
            <input id="std-gemba-data" type="date" value={piano.schedule_data || ''} onChange={event => setPiano({ schedule_data: event.target.value })} className={input} />
          </div>
          <div>
            <span className={label}>Partecipanti</span>
            <UserPicker
              value={(piano.roles_ids || []).map((id, index) => ({ id, name: piano.roles_nomi?.[index] || '' }))}
              onChange={selected => setPiano({ roles_ids: selected.map(item => item.id), roles_nomi: selected.map(item => item.name) })}
              mode="multi"
              placeholder=""
            />
          </div>
        </div>
        <GembaChecklist items={checklistItems} risposte={checklist} onChange={setCheck} locked={locked} />
        <ImageUpload images={dati.immagini || []} onChange={immagini => set({ immagini })} label="" maxImages={20} showCount={false} />
      </StepCard>
      <StepCard title="Ripristino delle condizioni di base">
        <RipristinoActionPlans kaizen={kaizen} kaizenId={kaizenId} carl={carl} locked={locked} />
      </StepCard>
    </div>
  )
}

function RipristinoActionPlans({ kaizen, kaizenId, carl, locked }) {
  const [plans, setPlans] = useState([])
  const [invio, setInvio] = useState(null)
  const [dettaglio, setDettaglio] = useState(null)
  const anagrafica = useCarlAnagrafica(kaizen)
  const piani = useCarlStati(plans)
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
      <div className="flex flex-wrap items-center justify-end gap-2">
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
              {piani.map(plan => (
                <tr key={plan._id} onClick={() => !locked && setForm({ plan })} className={locked ? '' : 'cursor-pointer hover:bg-gray-50'}>
                  <td className="px-3 py-2 font-mono text-xs text-gray-500">{plan.numero}</td>
                  <td className="px-3 py-2 font-medium">{plan.titolo}</td>
                  <td className="px-3 py-2 text-gray-600">{plan.responsabile || '—'}</td>
                  <td className="px-3 py-2 text-gray-600">{formatDate(plan.data_scadenza)}</td>
                  <td className="px-3 py-2 text-gray-600">{plan.stato || '—'}</td>
                  <td className="px-3 py-2" onClick={event => event.stopPropagation()}>
                    <CarlCell plan={plan} legacy={carl[plan._id]} locked={locked} onSend={setInvio} onOpen={setDettaglio} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {invio && (
        <CarlSendModal
          plan={invio}
          kaizen={kaizen}
          anagrafica={anagrafica}
          onClose={() => setInvio(null)}
          onSent={result => { if (result) setInvio(null); load() }}
        />
      )}
      {dettaglio && <CarlDetailModal carl={dettaglio} onClose={() => setDettaglio(null)} />}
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

const AP_STEP_RCA = 'std_v2_rca'

function vociRca(kaizen) {
  const dati = stepDati(kaizen, 'rca')
  if (Array.isArray(dati.voci)) return dati.voci
  const deployment = stepDati(kaizen, 'deployment')
  const perdite = Array.isArray(deployment.perdite) ? deployment.perdite : []
  return Object.keys(dati.analisi || {}).map(id => ({
    id,
    perdita: perdite.find(item => item.id === id)?.label || dati.analisi[id]?.effetto || 'Perdita',
  }))
}

function setRootCauseStato(rami, nodeId, stato) {
  const walk = nodes => nodes.map(node => {
    if (node.id === nodeId) return { ...node, root_cause_stato: stato }
    if (node.children?.length) return { ...node, children: walk(node.children) }
    return node
  })
  const next = {}
  Object.entries(rami || {}).forEach(([ramo, cause]) => {
    next[ramo] = Array.isArray(cause) ? walk(cause) : cause
  })
  return next
}

function Empty({ children }) {
  return <div className="bg-gray-50 rounded-lg p-8 text-center text-sm text-gray-400">{children}</div>
}

function PerditaTabs({ perdite, active, onSelect }) {
  return (
    <div role="tablist" aria-label="Perdite" className="flex flex-wrap gap-2">
      {perdite.map(item => (
        <button
          key={item.id}
          type="button"
          role="tab"
          aria-selected={item.id === active}
          onClick={() => onSelect(item.id)}
          title={item.perdita}
          className={`max-w-xs truncate rounded-lg border px-3 py-1.5 text-sm ${item.id === active ? 'border-primary bg-primary text-white' : 'border-gray-300 hover:bg-gray-50'}`}
        >
          {item.perdita || 'Senza nome'}
        </button>
      ))}
    </div>
  )
}

function RcaStep({ kaizen, setKaizen, kaizenId, locked, persist }) {
  const perdite = vociRca(kaizen)
  const dati = stepDati(kaizen, 'rca')
  const [active, setActive] = useState('')
  const [version, setVersion] = useState(0)
  const [form, setForm] = useState(null)
  const [plans, setPlans] = useState([])
  const [loading, setLoading] = useState(true)
  const [errore, setErrore] = useState('')
  const current = perdite.find(item => item.id === active) || perdite[0]
  const analisi = current ? (dati.analisi?.[current.id] || {}) : {}
  const carl = dati.carl || {}
  const load = async () => {
    setLoading(true)
    try {
      const res = await api.get(`/kaizens/${kaizenId}/action-plans`)
      setPlans((res.data || []).filter(plan => plan.gant_step_id === AP_STEP_RCA))
      setErrore('')
    } catch (err) {
      setErrore(err.response?.data?.detail || 'Impossibile caricare gli Action Plan')
    } finally {
      setLoading(false)
    }
  }
  useEffect(() => { load() }, [kaizenId])
  const setAnalisi = patch => updateStep(setKaizen, 'rca', currentDati => {
    const tutte = currentDati.analisi || {}
    const attuale = tutte[current.id] || {}
    return { ...currentDati, voci: perdite, analisi: { ...tutte, [current.id]: { ...attuale, ...patch } } }
  })
  const aggiungiPerdita = () => {
    const nuova = { id: uid(), perdita: '' }
    updateStep(setKaizen, 'rca', currentDati => ({ ...currentDati, voci: [...perdite, nuova] }))
    setActive(nuova.id)
  }
  const rinominaPerdita = valore => updateStep(setKaizen, 'rca', currentDati => ({
    ...currentDati,
    voci: perdite.map(item => (item.id === current.id ? { ...item, perdita: valore } : item)),
  }))
  const rimuoviPerdita = () => {
    if (!confirm(`Rimuovere l’analisi "${current.perdita || 'Senza nome'}"?`)) return
    updateStep(setKaizen, 'rca', currentDati => {
      const tutte = { ...(currentDati.analisi || {}) }
      delete tutte[current.id]
      return { ...currentDati, voci: perdite.filter(item => item.id !== current.id), analisi: tutte }
    })
    setActive('')
  }
  const apri = async rootCause => {
    const ok = await persist()
    if (!ok) { setErrore('Salva il Kaizen prima di creare l’Action Plan.'); return }
    setForm({
      plan: null,
      prefill: {
        parent_type: 'kaizen',
        parent_id: kaizenId,
        parent_label: `${kaizen.numero || ''} - ${kaizen.titolo || ''}`,
        pillar_id: kaizen.pillar_id || null,
        reparto: kaizen.reparto || '',
        linea: kaizen.linea || '',
        macchina: kaizen.macchina || '',
        gant_step_id: AP_STEP_RCA,
        route_source: rootCause
          ? { step_id: 'rca', anomaly_id: current.id, cause_id: rootCause.id }
          : { step_id: 'rca', anomaly_id: current.id },
        titolo: rootCause ? `Contromisura: ${(rootCause.label || 'causa radice').slice(0, 100)}` : '',
      },
    })
  }
  if (perdite.length === 0) {
    return (
      <StepCard title="6 · Analisi delle cause (RCA)">
        <Empty>Nessuna analisi.</Empty>
        {!locked && (
          <button type="button" onClick={aggiungiPerdita} className="flex items-center gap-1 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-light">
            <Plus size={16} /> Aggiungi perdita
          </button>
        )}
      </StepCard>
    )
  }
  const pianiPerdita = plans.filter(plan => plan.route_source?.anomaly_id === current.id)
  const definizione = analisi.definizione || {}
  const effetto = analisi.effetto ?? current.perdita
  const rami = analisi.rami || {}
  return (
    <div className="space-y-6">
      <StepCard title="6 · Analisi delle cause (RCA)">
        <div className="flex flex-wrap items-center gap-2">
          <PerditaTabs perdite={perdite} active={current.id} onSelect={setActive} />
          {!locked && (
            <button type="button" onClick={aggiungiPerdita} className="flex items-center gap-1 rounded-lg border border-primary px-3 py-1.5 text-sm font-medium text-primary hover:bg-gray-50">
              <Plus size={14} /> Aggiungi perdita
            </button>
          )}
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <div className="flex-1 min-w-[240px]">
            <label className={label} htmlFor="std-rca-perdita">Perdita</label>
            <input id="std-rca-perdita" value={current.perdita || ''} disabled={locked} onChange={event => rinominaPerdita(event.target.value)} placeholder="Descrivi la perdita da analizzare" className={input} />
          </div>
          {!locked && (
            <button type="button" onClick={rimuoviPerdita} className="rounded-lg border border-red-300 px-3 py-2 text-sm text-red-600 hover:bg-red-50">
              Rimuovi
            </button>
          )}
        </div>
        {errore && <p role="alert" className="text-sm text-red-700">{errore}</p>}
      </StepCard>
      <ProblemDefinition
        key={`def-${current.id}`}
        title={`5W + 1H · ${current.perdita || 'Perdita'}`}
        value={definizione}
        onChange={value => setAnalisi({ definizione: value })}
      />
      <StepCard title="Ishikawa">
        <IshikawaDiagram
          key={`ish-${current.id}-${version}`}
          effetto={effetto}
          rami={rami}
          onChange={data => setAnalisi({ effetto: data.effetto, rami: data.rami })}
        />
      </StepCard>
      <StepCard title="5 perché e cause radice">
        <FiveWhysFlowChart
          effetto={effetto}
          rami={rami}
          onValidateRootCause={(nodeId, stato) => {
            setAnalisi({ rami: setRootCauseStato(rami, nodeId, stato) })
            setVersion(value => value + 1)
          }}
          onCreateActionPlan={locked ? undefined : rootCause => apri(rootCause)}
        />
      </StepCard>
      <StepCard title="Contromisure">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm text-gray-600">{loading ? 'Caricamento...' : `${pianiPerdita.length} Action Plan per questa perdita`}</p>
          {!locked && (
            <button type="button" onClick={() => apri(null)} className="flex items-center gap-1 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-light">
              <Plus size={16} /> Nuovo Action Plan
            </button>
          )}
        </div>
        <PlanTable plans={pianiPerdita} kaizen={kaizen} carl={carl} locked={locked} loading={loading} onOpen={plan => setForm({ plan, prefill: null })} onReload={load} />
      </StepCard>
      {form && (
        <ActionPlanFormShared
          plan={form.plan}
          prefilledParent={form.prefill}
          onClose={() => setForm(null)}
          onSaved={() => { setForm(null); load() }}
        />
      )}
    </div>
  )
}

function PlanTable({ plans, kaizen, carl, locked, loading, onOpen, onReload }) {
  const [invio, setInvio] = useState(null)
  const [dettaglio, setDettaglio] = useState(null)
  const anagrafica = useCarlAnagrafica(kaizen)
  const piani = useCarlStati(plans)
  const formatDate = value => {
    if (!value) return '—'
    const date = new Date(value)
    return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleDateString('it-IT')
  }
  if (!loading && plans.length === 0) return <Empty>Nessun Action Plan.</Empty>
  return (
    <>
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
          {piani.map(plan => {
            return (
              <tr key={plan._id} onClick={() => !locked && onOpen(plan)} className={locked ? '' : 'cursor-pointer hover:bg-gray-50'}>
                <td className="px-3 py-2 font-mono text-xs text-gray-500">{plan.numero}</td>
                <td className="px-3 py-2 font-medium">{plan.titolo}</td>
                <td className="px-3 py-2 text-gray-600">{plan.responsabile || '—'}</td>
                <td className="px-3 py-2 text-gray-600">{formatDate(plan.data_scadenza)}</td>
                <td className="px-3 py-2 text-gray-600">{plan.stato || '—'}</td>
                <td className="px-3 py-2" onClick={event => event.stopPropagation()}>
                  <CarlCell plan={plan} legacy={carl[plan._id]} locked={locked} onSend={setInvio} onOpen={setDettaglio} />
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
    {invio && (
      <CarlSendModal
        plan={invio}
        kaizen={kaizen}
        anagrafica={anagrafica}
        onClose={() => setInvio(null)}
        onSent={result => { if (result) setInvio(null); onReload() }}
      />
    )}
    {dettaglio && <CarlDetailModal carl={dettaglio} onClose={() => setDettaglio(null)} />}
    </>
  )
}

function giorni(dal, al) {
  const a = new Date(`${dal}T12:00:00`)
  const b = new Date(`${al}T12:00:00`)
  if (Number.isNaN(a.getTime()) || Number.isNaN(b.getTime()) || a > b) return null
  return Math.round((b - a) / 86400000) + 1
}

const itDate = value => (value ? String(value).split('-').reverse().join('/') : '')

export function calcolaRisultato({ start, target, attuale, valore }) {
  const s = num(start)
  const t = num(target)
  const a = num(attuale)
  const v = num(valore)
  const variazione = s !== null && a !== null && s !== 0 ? (a - s) / Math.abs(s) * 100 : null
  const raggiungimento = s !== null && t !== null && a !== null && s !== t ? (s - a) / (s - t) * 100 : null
  const beneficio = s !== null && a !== null && v !== null ? (s - a) * v : null
  return { variazione, raggiungimento, beneficio }
}

function RisultatiStep({ kaizen, setKaizen, locked }) {
  const deployment = stepDati(kaizen, 'deployment')
  const obiettivi = righeObiettivi(kaizen)
  const etichetteStain = new Set((Array.isArray(deployment.perdite) ? deployment.perdite : []).filter(item => item.fonte === 'stain').map(item => item.label))
  const dati = stepDati(kaizen, 'risultati')
  const righe = dati.righe || {}
  const set = patch => updateStep(setKaizen, 'risultati', patch)
  const setRiga = (id, patch) => set(current => ({ ...current, righe: { ...(current.righe || {}), [id]: { ...((current.righe || {})[id] || {}), ...patch } } }))
  const stain = deployment.stain
  const driver = dati.driver_info || null
  const [busy, setBusy] = useState(false)
  const [messaggio, setMessaggio] = useState('')
  const [versioni, setVersioni] = useState([])
  const [driverBusy, setDriverBusy] = useState(false)
  const [driverMessaggio, setDriverMessaggio] = useState('')
  const versioneScelta = dati.driver_version || driver?.version_id || versioni[0]?.id || ''
  useEffect(() => {
    let attivo = true
    api.get('/economic-drivers/versions')
      .then(res => { if (attivo) setVersioni(Array.isArray(res.data) ? res.data : []) })
      .catch(() => { if (attivo) setDriverMessaggio('Elenco driver non disponibile: inserisci i valori a mano.') })
    return () => { attivo = false }
  }, [])
  const rows = obiettivi.map(obiettivo => {
    const riga = righe[obiettivo.id] || {}
    const start = obiettivo.start ?? ''
    const valoreDriver = valoreEffettivo(riga, driver)
    return {
      id: obiettivo.id,
      label: obiettivo.perdita || 'Senza nome',
      kpi: obiettivo.kpi || '',
      start,
      target: obiettivo.target ?? '',
      attuale: riga.attuale ?? '',
      automatico: riga.automatico === true,
      driverTipo: riga.driver_tipo || '',
      deDriver: usaDriver(riga, driver),
      valoreManuale: riga.valore ?? '',
      valoreDriver,
      ...calcolaRiga({ kpi: obiettivo.kpi, start, target: obiettivo.target, attuale: riga.attuale, prodBase: dati.prod_base, prodVerifica: dati.prod_verifica, valore: valoreDriver }),
    }
  })
  const { haBeneficio, totale } = totaleBeneficio(rows)
  const costi = num(dati.costi)
  const netto = haBeneficio ? totale - (costi || 0) : null
  const stainRows = rows.filter(row => etichetteStain.has(row.label))
  const righeVolumi = rows.filter(row => row.serveVerifica)
  const haBase = rows.some(row => row.serveBase)
  const periodoBaseline = deployment.periodo?.dal && deployment.periodo?.al
    ? `${itDate(deployment.periodo.dal)} – ${itDate(deployment.periodo.al)}`
    : stain?.dal && stain?.al ? `${itDate(stain.dal)} – ${itDate(stain.al)}` : ''
  const periodoVerifica = dati.verifica_dal && dati.verifica_al ? `${itDate(dati.verifica_dal)} – ${itDate(dati.verifica_al)}` : ''
  const avvisi = [
    ...messaggiVolumi(rows, dati.prod_base, dati.prod_verifica),
    ...rows.flatMap(row => row.problemi.map(problema => `${row.label}: ${problema}`)),
    ...righeVolumi.filter(row => row.evitata !== null && row.valoreDriver === null).map(row => `${row.label}: scegli il driver o inserisci i € per kg.`),
  ]
  const leggiDriver = async () => {
    if (!versioneScelta) { setDriverMessaggio('Nessuna versione driver pubblicata nei Settings: inserisci i valori a mano.'); return }
    if (!kaizen.reparto || !kaizen.linea) { setDriverMessaggio('Indica reparto e linea nell’Ambito del Kaizen per leggere il driver, oppure inserisci i valori a mano.'); return }
    setDriverBusy(true)
    setDriverMessaggio('Lettura driver in corso...')
    try {
      const res = await api.get(`/economic-drivers/${versioneScelta}/resolve`, { params: { department: kaizen.reparto, line: kaizen.linea } })
      const risorsa = res.data?.resource || {}
      const info = {
        version_id: res.data?.version_id || versioneScelta,
        year: res.data?.year || '',
        filename: res.data?.filename || '',
        code: risorsa.code || '',
        description: risorsa.description || '',
        department: kaizen.reparto,
        line: kaizen.linea,
        scarto: numero(risorsa.scarto),
        rework: numero(risorsa.rework),
        seconda_qualita: numero(risorsa.seconda_qualita),
        letto_il: new Date().toISOString(),
      }
      set({ driver_version: versioneScelta, driver_info: info })
      setDriverMessaggio('Driver letti. Scegli il tipo di driver per ogni perdita.')
    } catch (err) {
      const dettaglio = err.response?.data?.detail
      setDriverMessaggio(typeof dettaglio === 'string' ? `${dettaglio}. Puoi inserire i valori a mano.` : 'Lettura driver non riuscita: inserisci i valori a mano.')
    } finally {
      setDriverBusy(false)
    }
  }
  const leggiStain = async () => {
    const verificaGiorni = giorni(dati.verifica_dal, dati.verifica_al)
    if (!stain?.linea || !giorni(stain.dal, stain.al)) { setMessaggio('Carica prima le perdite da STAIN nel Deployment.'); return }
    if (!verificaGiorni) { setMessaggio('Indica un periodo di verifica valido.'); return }
    if (dati.verifica_dal <= stain.al) { setMessaggio(`La verifica deve iniziare dopo il ${stain.al.split('-').reverse().join('/')}.`); return }
    setBusy(true)
    setMessaggio('Lettura STAIN in corso...')
    try {
      const res = await api.get('/stain/scarti', {
        params: { dal: dati.verifica_dal, al: dati.verifica_al, linea: stain.linea, tipi: [...(stain.tipi || [])].sort().join(',') },
        timeout: 180000,
      })
      const pareto = res.data?.pareto || []
      set(current => {
        const next = { ...(current.righe || {}) }
        stainRows.forEach(row => {
          const trovato = pareto.find(item => [item.codice, item.causale].filter(Boolean).join(' - ') === row.label)
          const kg = trovato ? Number(trovato.kg) || 0 : 0
          next[row.id] = { ...(next[row.id] || {}), attuale: Math.round(kg * 100) / 100, automatico: true }
        })
        return { ...current, righe: next, letto_il: new Date().toISOString() }
      })
      setMessaggio(`Perdite STAIN del periodo di verifica (${verificaGiorni} giorni) riportate in Attuale. Indica le produzioni dei due periodi.`)
    } catch (err) {
      setMessaggio(err.response?.data?.detail || 'Lettura STAIN non riuscita')
    } finally {
      setBusy(false)
    }
  }
  if (rows.length === 0) {
    return (
      <StepCard title="7 · Risultati e benefici">
        <Empty>Aggiungi le righe negli Obiettivi.</Empty>
      </StepCard>
    )
  }
  return (
    <StepCard title="7 · Risultati e benefici">
      {stainRows.length > 0 && (
        <div className="rounded-lg border bg-gray-50 p-3 space-y-3">
          <p className="text-sm font-medium">Dati automatici da STAIN</p>
          <div className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_auto] gap-3 items-end">
            <div>
              <label className={label} htmlFor="std-ver-dal">Verifica da</label>
              <input id="std-ver-dal" type="date" value={dati.verifica_dal || ''} disabled={locked || busy} onChange={event => set({ verifica_dal: event.target.value })} className={input} />
            </div>
            <div>
              <label className={label} htmlFor="std-ver-al">Verifica a</label>
              <input id="std-ver-al" type="date" value={dati.verifica_al || ''} disabled={locked || busy} onChange={event => set({ verifica_al: event.target.value })} className={input} />
            </div>
            <button type="button" onClick={leggiStain} disabled={locked || busy} className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-light disabled:opacity-50">
              {busy ? 'Lettura...' : 'Leggi da STAIN'}
            </button>
          </div>
          {messaggio && <p role="status" className="text-xs text-gray-600">{messaggio}</p>}
        </div>
      )}

      {righeVolumi.length > 0 && (
        <div className="rounded-lg border bg-gray-50 p-3 space-y-3">
          <p className="text-sm font-medium">Volumi prodotti</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {haBase && (
              <div>
                <label className={label} htmlFor="std-prod-base">Produzione periodo baseline (kg)</label>
                <input id="std-prod-base" type="number" min="0" step="any" value={dati.prod_base ?? ''} disabled={locked} onChange={event => set({ prod_base: event.target.value })} className={input} />
                {periodoBaseline && <span className="mt-1 block text-[11px] text-gray-500">Baseline {periodoBaseline}</span>}
              </div>
            )}
            <div>
              <label className={label} htmlFor="std-prod-ver">Produzione periodo di verifica (kg)</label>
              <input id="std-prod-ver" type="number" min="0" step="any" value={dati.prod_verifica ?? ''} disabled={locked} onChange={event => set({ prod_verifica: event.target.value })} className={input} />
              {periodoVerifica && <span className="mt-1 block text-[11px] text-gray-500">Verifica {periodoVerifica}</span>}
            </div>
          </div>
        </div>
      )}

      {righeVolumi.length > 0 && (
        <div className="rounded-lg border bg-gray-50 p-3 space-y-3">
          <p className="text-sm font-medium">Driver economici (€/kg)</p>
          <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-3 items-end">
            <div>
              <label className={label} htmlFor="std-driver-ver">Versione driver</label>
              <select id="std-driver-ver" value={versioneScelta} disabled={locked || driverBusy} onChange={event => set({ driver_version: event.target.value })} className={input}>
                {!versioni.length && <option value="">Nessuna versione pubblicata</option>}
                {versioni.map(item => <option key={item.id} value={item.id}>{item.year} · {item.filename}</option>)}
              </select>
            </div>
            <button type="button" onClick={leggiDriver} disabled={locked || driverBusy || !versioneScelta} className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-light disabled:opacity-50">
              {driverBusy ? 'Lettura...' : 'Leggi driver della linea'}
            </button>
          </div>
          {driver && (
            <p className="text-xs text-gray-600">
              {driver.filename} · risorsa {driver.code}{driver.description ? ` ${driver.description}` : ''} · linea {driver.line} · scarto {fmt(driver.scarto)} €/kg · rework {fmt(driver.rework)} €/kg · seconda qualità {fmt(driver.seconda_qualita)} €/kg
            </p>
          )}
          {driver && driver.version_id !== versioneScelta && <p className="text-xs text-amber-800">Versione cambiata: premi “Leggi driver della linea” per usarla.</p>}
          {driverMessaggio && <p role="status" className="text-xs text-gray-600">{driverMessaggio}</p>}
        </div>
      )}

      <div className="overflow-x-auto rounded-lg border">
        <table className="w-full text-sm min-w-[1180px]">
          <thead className="bg-gray-50 text-xs uppercase text-gray-500">
            <tr>
              <th className="px-3 py-2 text-left">Perdita</th>
              <th className="px-3 py-2 text-left w-16">KPI</th>
              <th className="px-3 py-2 text-right w-24">Start</th>
              <th className="px-3 py-2 text-right w-24">Target</th>
              <th className="px-3 py-2 text-left w-32">Attuale</th>
              <th className="px-3 py-2 text-right w-28">% risparmiata</th>
              <th className="px-3 py-2 text-right w-28">Raggiungimento</th>
              <th className="px-3 py-2 text-left w-44">Driver</th>
              <th className="px-3 py-2 text-left w-32">€ per unità</th>
              <th className="px-3 py-2 text-right w-28">Evitato</th>
              <th className="px-3 py-2 text-right w-28">Beneficio €</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {rows.map(row => (
              <tr key={row.id}>
                <td className="px-3 py-2 font-medium">{row.label}</td>
                <td className="px-3 py-2 text-gray-600">{row.kpi || '—'}</td>
                <td className="px-3 py-2 text-right tabular-nums">{fmt(num(row.start))}</td>
                <td className="px-3 py-2 text-right tabular-nums">{fmt(num(row.target))}</td>
                <td className="px-3 py-2">
                  <input type="number" step="any" value={row.attuale} disabled={locked} onChange={event => setRiga(row.id, { attuale: event.target.value, automatico: false })} aria-label={`Attuale ${row.label}`} className={input} />
                  {row.automatico && <span className="text-[11px] text-gray-500">da STAIN</span>}
                </td>
                <td className={`px-3 py-2 text-right tabular-nums font-medium ${row.risparmioPct === null ? 'text-gray-400' : row.risparmioPct > 0 ? 'text-green-700' : row.risparmioPct < 0 ? 'text-red-700' : 'text-gray-700'}`}>
                  {row.risparmioPct === null ? '—' : `${fmt(row.risparmioPct)}%`}
                </td>
                <td className={`px-3 py-2 text-right tabular-nums font-medium ${row.raggiungimento === null ? 'text-gray-400' : row.raggiungimento >= 100 ? 'text-green-700' : row.raggiungimento < 0 ? 'text-red-700' : 'text-gray-700'}`}>
                  {row.raggiungimento === null ? '—' : `${fmt(row.raggiungimento)}%`}
                </td>
                <td className="px-3 py-2">
                  {row.serveVerifica ? (
                    <select value={row.driverTipo} disabled={locked} onChange={event => setRiga(row.id, { driver_tipo: event.target.value })} aria-label={`Driver ${row.label}`} className={input}>
                      <option value="">Seleziona</option>
                      {DRIVER_TIPI.map(item => {
                        const valore = item.id === 'manuale' ? null : numero(driver?.[item.id])
                        return (
                          <option key={item.id} value={item.id} disabled={item.id !== 'manuale' && valore === null}>
                            {item.label}{valore !== null ? ` · ${fmt(valore)} €/kg` : ''}
                          </option>
                        )
                      })}
                    </select>
                  ) : <span className="text-xs text-gray-400">—</span>}
                </td>
                <td className="px-3 py-2">
                  {row.deDriver ? (
                    <span className="tabular-nums" title="Valore del driver economico">{fmt(row.valoreDriver)} €/kg</span>
                  ) : (
                    <input type="number" min="0" step="any" value={row.valoreManuale} disabled={locked} onChange={event => setRiga(row.id, { valore: event.target.value, ...(row.driverTipo && row.driverTipo !== 'manuale' ? { driver_tipo: 'manuale' } : {}) })} aria-label={`Euro per unità ${row.label}`} className={input} />
                  )}
                </td>
                <td className={`px-3 py-2 text-right tabular-nums ${row.evitata === null ? 'text-gray-400' : row.evitata < 0 ? 'text-red-700' : 'text-gray-700'}`}>
                  {row.evitata === null ? '—' : `${fmt(row.evitata)} ${row.unitaEvitata}`}
                </td>
                <td className={`px-3 py-2 text-right tabular-nums font-medium ${row.beneficio > 0 ? 'text-green-700' : row.beneficio < 0 ? 'text-red-700' : 'text-gray-500'}`}>
                  {row.beneficio === null ? '—' : `${fmt(row.beneficio)} €`}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {avvisi.length > 0 && (
        <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 space-y-1">
          {[...new Set(avvisi)].map(testo => <p key={testo}>{testo}</p>)}
        </div>
      )}
      <p className="text-xs text-gray-500">Perdite in kg o %: kg attesi = produzione di verifica × perdita % della baseline; kg evitati = attesi − perdita attuale; beneficio = kg evitati × € per kg del driver. Altre unità: beneficio = (start − attuale) × € per unità. Raggiungimento = riduzione ottenuta / riduzione prevista dal target.</p>
      <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
        <div className="rounded-lg bg-gray-50 p-3">
          <div className="text-xs text-gray-500 uppercase">Beneficio totale</div>
          <div className="text-lg font-bold">{haBeneficio ? `${fmt(totale)} €` : '—'}</div>
        </div>
        <div>
          <label className={label} htmlFor="std-costi">Costi implementazione €</label>
          <input id="std-costi" type="number" min="0" step="any" value={dati.costi ?? ''} disabled={locked} onChange={event => set({ costi: event.target.value })} className={input} />
        </div>
        <div className="md:col-span-2">
          <label className={label} htmlFor="std-costi-note">Descrizione dei costi</label>
          <input id="std-costi-note" value={dati.costi_note || ''} disabled={locked} onChange={event => set({ costi_note: event.target.value })} className={input} />
        </div>
        <div className="rounded-lg bg-gray-50 p-3 md:col-span-4">
          <span className="text-xs text-gray-500 uppercase">Beneficio netto </span>
          <strong className={netto > 0 ? 'text-green-700' : netto < 0 ? 'text-red-700' : ''}>{netto === null ? '—' : `${fmt(netto)} €`}</strong>
        </div>
      </div>
      <div>
        <label className={label} htmlFor="std-note-ris">Note</label>
        <textarea id="std-note-ris" rows={2} value={dati.note || ''} disabled={locked} onChange={event => set({ note: event.target.value })} className={input} />
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={Boolean(dati.verificato)} disabled={locked} onChange={event => set({ verificato: event.target.checked, verificato_il: event.target.checked ? new Date().toISOString() : '' })} className="w-4 h-4" />
        Risultato verificato
        {dati.verificato && dati.verificato_il && <span className="text-xs text-gray-500">{new Date(dati.verificato_il).toLocaleDateString('it-IT')}</span>}
      </label>
    </StepCard>
  )
}

function documentLabel(doc) {
  return `${doc.tipo} ${String(doc.numero || '').replace(/^(OPL|SOP)-/i, '')} - ${doc.titolo || ''}`
}

function DocumentSearch({ documents, excludedIds, onPick, id }) {
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const term = query.trim().toLowerCase()
  const matches = documents.filter(doc => !excludedIds.includes(doc._id) && (!term || documentLabel(doc).toLowerCase().includes(term)))
  const visible = matches.slice(0, 8)
  return (
    <div>
      <input
        id={id}
        type="search"
        aria-label="Cerca OPL o SOP"
        autoComplete="off"
        value={query}
        onChange={event => { setQuery(event.target.value); setOpen(true) }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        className={input}
      />
      {open && (
        <ul onMouseDown={event => event.preventDefault()} className="absolute right-0 z-30 mt-1 max-h-80 w-[34rem] max-w-[90vw] overflow-y-auto rounded-lg border bg-white shadow-xl">
          {visible.map(doc => (
            <li key={doc._id}>
              <button
                type="button"
                onClick={() => { onPick(doc); setQuery(''); setOpen(false) }}
                className="block w-full whitespace-normal break-words px-3 py-2 text-left text-sm hover:bg-gray-100"
              >
                {documentLabel(doc)}
              </button>
            </li>
          ))}
          {visible.length === 0 && <li className="px-3 py-2 text-xs text-gray-400">Nessun risultato</li>}
          {matches.length > visible.length && <li className="px-3 py-2 text-xs text-gray-400">Mostrati {visible.length} di {matches.length}: affina la ricerca</li>}
        </ul>
      )}
    </div>
  )
}

function StandardizzazioneStep({ kaizen, setKaizen, locked, persist }) {
  const dati = stepDati(kaizen, 'standardizzazione')
  const blocco = dati.standardizzazione_v2 || {}
  const standards = Array.isArray(blocco.standards) ? blocco.standards : []
  const [documents, setDocuments] = useState([])
  const [errore, setErrore] = useState('')
  const [creating, setCreating] = useState(null)
  const [preview, setPreview] = useState(null)
  const setStandards = next => updateStep(setKaizen, 'standardizzazione', current => ({
    ...current,
    standardizzazione_v2: { ...(current.standardizzazione_v2 || {}), standards: typeof next === 'function' ? next(current.standardizzazione_v2?.standards || []) : next },
  }))
  const patch = (id, values) => setStandards(rows => rows.map(row => (row.id === id ? { ...row, ...values } : row)))
  const loadDocuments = async () => {
    try {
      const res = await api.get('/documenti/')
      const loaded = (res.data || []).filter(doc => ['OPL', 'SOP'].includes(doc.tipo))
      setDocuments(loaded)
      return loaded
    } catch {
      setErrore('Documenti non disponibili: riprova.')
      return null
    }
  }
  useEffect(() => { loadDocuments() }, [])
  const addDocument = (rowId, doc) => {
    if (!doc?._id) return
    setStandards(rows => rows.map(row => (row.id !== rowId || (row.documents || []).some(entry => entry.id === doc._id)
      ? row
      : { ...row, documents: [...(row.documents || []), { id: doc._id, label: documentLabel(doc) }] })))
  }
  const handleCreated = async createdId => {
    const current = creating
    setCreating(null)
    const loaded = await loadDocuments()
    if (!current || !createdId) return
    const ids = Array.isArray(createdId) ? createdId : [createdId]
    let missing = false
    ids.forEach(id => {
      const doc = (loaded || []).find(item => item._id === id)
      if (doc) addDocument(current.rowId, doc)
      else missing = true
    })
    if (missing) setErrore('Documento creato ma non collegato: collegalo dall’elenco.')
  }
  const initial = { titolo: creating?.titolo || '', reparto: kaizen.reparto || '', linea: kaizen.linea || '', macchina: kaizen.macchina || '' }
  return (
    <div className="space-y-6">
      <StepCard title="8 · Standardizzazione">
        {errore && <p role="alert" className="text-sm text-red-700">{errore}</p>}
        {standards.length > 0 && (
          <div className="hidden lg:grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.3fr)_2rem] gap-4 px-3 text-xs font-bold uppercase text-gray-600">
            <span>Soluzione / Miglioramento</span>
            <span>Descrizione</span>
            <span>Allega procedura</span>
            <span />
          </div>
        )}
        {standards.map(row => (
          <article key={row.id} className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.3fr)_2rem] gap-4 rounded-lg border p-3 items-start">
            <div className="space-y-2 min-w-0">
              <label className="block text-xs font-bold uppercase text-gray-600 lg:hidden" htmlFor={`std-imp-${row.id}`}>Soluzione / Miglioramento</label>
              <input id={`std-imp-${row.id}`} aria-label="Soluzione" value={row.improvement || ''} disabled={locked} onChange={event => patch(row.id, { improvement: event.target.value })} className={input} />
            </div>
            <div className="min-w-0">
              <label className="block text-xs font-bold uppercase text-gray-600 mb-1 lg:hidden" htmlFor={`std-chg-${row.id}`}>Descrizione</label>
              <textarea id={`std-chg-${row.id}`} aria-label="Descrizione" rows={3} value={row.change || ''} disabled={locked} onChange={event => patch(row.id, { change: event.target.value })} className={input} />
            </div>
            <div className="relative space-y-2 min-w-0">
              <span className="block text-xs font-bold uppercase text-gray-600 lg:hidden">Allega procedura</span>
              {(row.documents || []).map(entry => (
                <div key={entry.id} className="flex items-center gap-1 min-w-0">
                  <button type="button" onClick={() => setPreview(documents.find(doc => doc._id === entry.id) || null)} className="min-w-0 flex-1 truncate rounded border bg-gray-50 px-2 py-1.5 text-left text-sm text-primary hover:underline" title={entry.label}>
                    {entry.label || 'Documento collegato'}
                  </button>
                  {!locked && (
                    <button type="button" aria-label="Scollega documento" onClick={() => patch(row.id, { documents: row.documents.filter(item => item.id !== entry.id) })} className="rounded p-1.5 text-gray-500 hover:bg-gray-100">
                      <X size={14} />
                    </button>
                  )}
                </div>
              ))}
              {!locked && (
                <div className="flex gap-2 min-w-0">
                  <div className="min-w-0 flex-1">
                    <DocumentSearch
                      id={`std-doc-${row.id}`}
                      documents={documents}
                      excludedIds={(row.documents || []).map(entry => entry.id)}
                      onPick={doc => addDocument(row.id, doc)}
                    />
                  </div>
                  <button type="button" onClick={() => setCreating({ rowId: row.id, titolo: row.improvement || row.change || '', mode: 'choice' })} className="shrink-0 rounded-lg border border-primary px-3 py-2 text-sm font-medium text-primary hover:bg-gray-50">
                    Nuova OPL / SOP
                  </button>
                </div>
              )}
            </div>
            <div className="flex lg:justify-end">
              {!locked && (
                <button type="button" aria-label="Rimuovi standard" title="Rimuovi" onClick={() => { if (confirm('Rimuovere questo standard?')) setStandards(rows => rows.filter(item => item.id !== row.id)) }} className="rounded p-1.5 text-red-500 hover:bg-red-50">
                  <X size={16} />
                </button>
              )}
            </div>
          </article>
        ))}
        {!locked && (
          <button type="button" onClick={() => setStandards(rows => [...rows, { id: uid(), improvement: '', change: '', documents: [] }])} className="flex items-center gap-1 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-light">
            <Plus size={16} /> Aggiungi standard
          </button>
        )}
      </StepCard>
      <TrainingPlan
        stepData={{ dati }}
        allStepsData={kaizen.steps_data || {}}
        standard
        onChange={async ({ dati: nextDati }) => {
          updateStep(setKaizen, 'standardizzazione', current => ({ ...current, documenti_extra: nextDati.documenti_extra || [] }))
          const ok = await persist()
          if (!ok) throw new Error('Salvataggio non riuscito')
          return true
        }}
      />
      {creating?.mode === 'choice' && (
        <OplChoiceModal
          onClose={() => setCreating(null)}
          onImport={() => setCreating(current => ({ ...current, mode: 'import' }))}
          onSop={() => setCreating(current => ({ ...current, mode: 'sop' }))}
        />
      )}
      {creating?.mode === 'import' && <OplImportModal onClose={() => setCreating(null)} onImported={created => (created?.length ? handleCreated(created[0].id) : loadDocuments())} />}
      {creating?.mode === 'sop' && <SopImportModal initial={initial} onClose={() => setCreating(null)} onImported={created => (created?.length ? handleCreated(created.map(item => item.id)) : loadDocuments())} />}
      {preview && <PreviewModal doc={preview} onClose={() => setPreview(null)} />}
    </div>
  )
}

function EspansioneStep({ kaizen, setKaizen, locked, persist }) {
  const dati = stepDati(kaizen, 'espansione')
  const righe = Array.isArray(dati.righe) ? dati.righe : []
  const standards = (stepDati(kaizen, 'standardizzazione').standardizzazione_v2?.standards || [])
    .filter(row => String(row.improvement || row.change || '').trim())
  const [reparti, setReparti] = useState([])
  const set = patch => updateStep(setKaizen, 'espansione', patch)
  const setRighe = fn => set(current => ({ ...current, righe: fn(Array.isArray(current.righe) ? current.righe : []) }))
  const patch = (id, values) => setRighe(rows => rows.map(row => (row.id === id ? { ...row, ...values } : row)))
  useEffect(() => {
    api.get('/reparti/').then(res => setReparti(res.data || [])).catch(() => setReparti([]))
  }, [])
  const linee = reparti
    .filter(rep => rep.attivo !== false)
    .flatMap(rep => (rep.linee || []).filter(line => line.attivo !== false).map(line => ({
      key: `${rep._id || rep.nome}:${line.id || line.nome}`,
      reparto: rep.nome,
      linea: line.nome,
    })))
  return (
    <div className="space-y-6">
      <StepCard title="9 · Espansione orizzontale">
        {righe.length === 0 ? <Empty>Nessuna linea destinataria.</Empty> : (
          <div className="overflow-x-auto rounded-lg border">
            <table className="w-full text-sm min-w-[860px]">
              <thead className="bg-gray-50 text-xs uppercase text-gray-500">
                <tr>
                  <th className="px-3 py-2 text-left">Soluzione</th>
                  <th className="px-3 py-2 text-left w-56">Linea</th>
                  <th className="px-3 py-2 text-left w-56">Responsabile</th>
                  <th className="px-3 py-2 text-left w-36">Scadenza</th>
                  <th className="px-3 py-2 text-left w-36">Stato</th>
                  <th className="px-3 py-2 w-10"><span className="sr-only">Rimuovi</span></th>
                </tr>
              </thead>
              <tbody className="divide-y align-top">
                {righe.map(row => (
                  <tr key={row.id}>
                    <td className="px-3 py-2">
                      <select
                        value={row.standard_id || ''}
                        disabled={locked}
                        aria-label="Soluzione"
                        onChange={event => {
                          const std = standards.find(item => item.id === event.target.value)
                          patch(row.id, { standard_id: std?.id || '', soluzione: std ? (std.improvement || std.change) : row.soluzione })
                        }}
                        className={input}
                      >
                        <option value="">{row.soluzione || 'Seleziona soluzione'}</option>
                        {standards.map(std => <option key={std.id} value={std.id}>{std.improvement || std.change}</option>)}
                      </select>
                    </td>
                    <td className="px-3 py-2">
                      <select
                        value={row.lineKey || ''}
                        disabled={locked}
                        aria-label="Linea destinataria"
                        onChange={event => {
                          const line = linee.find(item => item.key === event.target.value)
                          patch(row.id, { lineKey: line?.key || '', reparto: line?.reparto || '', linea: line?.linea || '' })
                        }}
                        className={input}
                      >
                        <option value="">Seleziona linea</option>
                        {row.lineKey && !linee.some(item => item.key === row.lineKey) && <option value={row.lineKey}>{row.reparto} / {row.linea}</option>}
                        {linee.map(line => <option key={line.key} value={line.key}>{line.reparto} / {line.linea}</option>)}
                      </select>
                    </td>
                    <td className="px-3 py-2">
                      <UserPicker value={row.owner || null} onChange={owner => patch(row.id, { owner })} mode="single" placeholder="Responsabile" />
                    </td>
                    <td className="px-3 py-2">
                      <input type="date" value={row.scadenza || ''} disabled={locked} aria-label="Scadenza" onChange={event => patch(row.id, { scadenza: event.target.value })} className={input} />
                    </td>
                    <td className="px-3 py-2">
                      <select value={row.stato || 'Da fare'} disabled={locked} aria-label="Stato" onChange={event => patch(row.id, { stato: event.target.value })} className={input}>
                        {['Da fare', 'In corso', 'Completata', 'Non applicabile'].map(item => <option key={item} value={item}>{item}</option>)}
                      </select>
                    </td>
                    <td className="px-3 py-2 text-right">
                      {!locked && (
                        <button type="button" aria-label="Rimuovi linea" onClick={() => setRighe(rows => rows.filter(item => item.id !== row.id))} className="p-1 rounded text-red-500 hover:bg-red-50">
                          <X size={14} />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {!locked && (
          <button type="button" onClick={() => setRighe(rows => [...rows, { id: uid(), standard_id: '', soluzione: '', lineKey: '', reparto: '', linea: '', owner: null, scadenza: '', stato: 'Da fare' }])} className="flex items-center gap-1 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-light">
            <Plus size={16} /> Aggiungi linea
          </button>
        )}
      </StepCard>
      <MpInfoStandard kaizen={kaizen} standards={standards} locked={locked} persist={persist} />
    </div>
  )
}

function MpInfoStandard({ kaizen, standards, locked, persist }) {
  const [recipients, setRecipients] = useState([])
  const [items, setItems] = useState([])
  const [draft, setDraft] = useState(null)
  const [busy, setBusy] = useState(false)
  const [errore, setErrore] = useState('')
  const [notice, setNotice] = useState('')
  const kaizenId = kaizen?._id
  const load = async () => {
    if (!kaizenId) return
    try {
      const [targets, proposals] = await Promise.all([
        api.get('/mp-info/recipients'),
        api.get('/mp-info/', { params: { kaizen_id: kaizenId } }),
      ])
      setRecipients(targets.data || [])
      setItems(proposals.data?.items || [])
      setErrore('')
    } catch (err) {
      setErrore(err.response?.data?.detail || 'MP Info non disponibili')
    }
  }
  useEffect(() => { load() }, [kaizenId])
  const send = async event => {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    setErrore('')
    try {
      const ok = await persist()
      if (!ok) throw new Error('Salva il Kaizen e riprova.')
      await api.post('/mp-info/', {
        kaizen_id: kaizenId,
        standard_id: draft.standard_id,
        pillar_id: draft.pillar_id,
        title: draft.title.trim(),
        learning: draft.learning.trim(),
        attachments: [],
      })
      setDraft(null)
      setNotice('MP Info inviata al pilastro.')
      await load()
    } catch (err) {
      setErrore(typeof err.response?.data?.detail === 'string' ? err.response.data.detail : err.message || 'Invio non riuscito')
    } finally {
      setBusy(false)
    }
  }
  const duplicato = draft && items.some(item => item.standard_id === draft.standard_id && item.pillar_id === draft.pillar_id)
  return (
    <StepCard title="MP Info · facoltative">
      <div className="flex flex-wrap items-center gap-2">
        {!locked && (
          <button
            type="button"
            disabled={!standards.length || !recipients.length}
            onClick={() => {
              const std = standards.length === 1 ? standards[0] : null
              setDraft({ standard_id: std?.id || '', pillar_id: recipients.length === 1 ? recipients[0].id : '', title: String(std?.improvement || std?.change || '').slice(0, 180), learning: '' })
              setNotice('')
            }}
            className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-light disabled:opacity-50"
          >
            Proponi MP Info
          </button>
        )}
        {standards.length > 0 && !recipients.length && <span className="text-xs text-amber-800">Abilita MP Info sul pilastro destinatario nei Settings.</span>}
      </div>
      {errore && <p role="alert" className="text-sm text-red-700">{errore}</p>}
      {notice && <p role="status" className="text-sm text-green-800">{notice}</p>}
      {items.length > 0 && (
        <div className="divide-y rounded-lg border">
          {items.map(item => (
            <div key={item._id} className="flex flex-wrap justify-between gap-2 p-3">
              <span>
                <strong className="text-sm">{item.title}</strong>
                <span className="block text-xs text-gray-500">{item.pillar_label}</span>
              </span>
              <span className="self-start rounded bg-gray-100 px-2 py-1 text-xs">{item.status}</span>
            </div>
          ))}
        </div>
      )}
      {draft && (
        <form onSubmit={send} className="space-y-3 rounded-lg border p-3">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className={label} htmlFor="mp-std">Soluzione</label>
              <select id="mp-std" required value={draft.standard_id} onChange={event => {
                const std = standards.find(item => item.id === event.target.value)
                setDraft(current => ({ ...current, standard_id: event.target.value, title: String(std?.improvement || std?.change || '').slice(0, 180) }))
              }} className={input}>
                <option value="">Seleziona soluzione</option>
                {standards.map(std => <option key={std.id} value={std.id}>{std.improvement || std.change}</option>)}
              </select>
            </div>
            <div>
              <label className={label} htmlFor="mp-pillar">Pilastro destinatario</label>
              <select id="mp-pillar" required value={draft.pillar_id} onChange={event => setDraft(current => ({ ...current, pillar_id: event.target.value }))} className={input}>
                <option value="">Seleziona pilastro</option>
                {recipients.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
              </select>
            </div>
          </div>
          <div>
            <label className={label} htmlFor="mp-title">Titolo</label>
            <input id="mp-title" required maxLength={180} value={draft.title} onChange={event => setDraft(current => ({ ...current, title: event.target.value }))} className={input} />
          </div>
          <div>
            <label className={label} htmlFor="mp-learning">Cosa prevedere sulle future macchine</label>
            <textarea id="mp-learning" required maxLength={5000} rows={3} value={draft.learning} onChange={event => setDraft(current => ({ ...current, learning: event.target.value }))} className={input} />
          </div>
          {duplicato && <p className="text-sm text-amber-800">Soluzione già proposta a questo pilastro.</p>}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setDraft(null)} disabled={busy} className="rounded-lg border px-3 py-2 text-sm">Annulla</button>
            <button type="submit" disabled={busy || duplicato || !draft.title.trim() || !draft.learning.trim()} className="rounded-lg bg-primary px-4 py-2 text-sm text-white disabled:opacity-50">
              {busy ? 'Invio...' : 'Invia al pilastro'}
            </button>
          </div>
        </form>
      )}
    </StepCard>
  )
}
