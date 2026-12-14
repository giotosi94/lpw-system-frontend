import { useEffect, useState } from 'react'
import { Plus, X } from 'lucide-react'
import api from '../../services/api'
import ParetoChart from '../pillar/ParetoChart'
import WasteReworkPareto from './WasteReworkPareto'
import ActionPlanFormShared from '../ActionPlanFormShared'
import ImageUpload from '../ImageUpload'
import UserPicker from '../UserPicker'
import ProblemDefinition from './ProblemDefinition'
import IshikawaDiagram from './IshikawaDiagram'
import FiveWhysFlowChart from './FiveWhysFlowChart'
import TrainingPlan from '../major/routes/processScrapReduction/TrainingPlan'
import OplNativaModal from '../opl/OplNativaModal'
import OplImportModal from '../opl/OplImportModal'
import { OplChoiceModal, SopUploadModal, PreviewModal } from '../../pages/DocumentiPage'

export const STANDARD_V2_TAB_IDS = ['v2_deployment', 'v2_gemba', 'v2_obiettivi', 'v2_rca', 'v2_risultati', 'v2_standardizzazione', 'v2_espansione']

export function buildStandardV2Tabs(isAdmin) {
  const tabs = [
    { id: 'setup', label: '1 · Ambito & Team' },
    { id: 'v2_deployment', label: '2 · Deployment perdite' },
    { id: 'v2_gemba', label: '3 · Gemba & ripristino' },
    { id: 'v2_obiettivi', label: '4 · Obiettivi' },
    { id: 'masterplan', label: '5 · Master Plan' },
    { id: 'v2_rca', label: '6 · RCA' },
    { id: 'v2_risultati', label: '7 · Risultati e benefici' },
    { id: 'v2_standardizzazione', label: '8 · Standardizzazione & training' },
    { id: 'v2_espansione', label: '9 · Espansione' },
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
    <section className="bg-white rounded-xl shadow p-4 sm:p-6 space-y-4 min-w-0">
      <div>
        <h3 className="bg-primary text-white text-center py-2 rounded-lg font-bold">{title}</h3>
      </div>
      {children}
    </section>
  )
}

export default function StandardV2Steps({ activeTab, kaizen, setKaizen, kaizenId, locked = false, onPersist }) {
  if (!kaizen || !STANDARD_V2_TAB_IDS.includes(activeTab)) return null
  const persist = async () => (onPersist ? onPersist() : true)
  if (activeTab === 'v2_deployment') return <DeploymentStep kaizen={kaizen} setKaizen={setKaizen} locked={locked} />
  if (activeTab === 'v2_gemba') return <GembaStep kaizen={kaizen} setKaizen={setKaizen} kaizenId={kaizenId} locked={locked} />
  if (activeTab === 'v2_rca') return <RcaStep kaizen={kaizen} setKaizen={setKaizen} kaizenId={kaizenId} locked={locked} persist={persist} />
  if (activeTab === 'v2_risultati') return <RisultatiStep kaizen={kaizen} setKaizen={setKaizen} locked={locked} />
  if (activeTab === 'v2_standardizzazione') return <StandardizzazioneStep kaizen={kaizen} setKaizen={setKaizen} locked={locked} persist={persist} />
  if (activeTab === 'v2_espansione') return <EspansioneStep kaizen={kaizen} setKaizen={setKaizen} locked={locked} persist={persist} />
  return <ObiettiviStep kaizen={kaizen} setKaizen={setKaizen} locked={locked} />
}

function DeploymentStep({ kaizen, setKaizen, locked }) {
  const dati = stepDati(kaizen, 'deployment')
  const fonte = dati.fonte || 'manuale'
  const periodo = dati.periodo || { dal: dati.stain?.dal || '', al: dati.stain?.al || '' }
  const perdite = Array.isArray(dati.perdite) ? dati.perdite : []
  const selezionate = Array.isArray(dati.selezionate) ? dati.selezionate : []
  const vociWaste = Array.isArray(dati.voci_waste) ? dati.voci_waste : []
  const set = patch => updateStep(setKaizen, 'deployment', patch)
  const sorted = [...perdite].sort((a, b) => (num(b.value) || 0) - (num(a.value) || 0))
  const unita = [...new Set(perdite.map(item => item.unit).filter(Boolean))]
  const unitaComune = unita.length === 1 ? unita[0] : ''
  const perditeFonte = sorted.filter(item => (fonte === 'stain' ? item.fonte === 'stain' : item.fonte !== 'stain' && item.fonte !== 'waste_rework'))
  const totaleFonte = perditeFonte.reduce((sum, item) => sum + (num(item.value) || 0), 0)

  const sostituisciStain = (items, extra = {}) => {
    const attuali = perdite.filter(item => item.fonte === 'stain')
    if (attuali.length && !confirm(`Sostituire le ${attuali.length} perdite STAIN attuali con quelle caricate?`)) return
    set(current => ({
      ...current,
      ...extra,
      perdite: [...(current.perdite || []).filter(item => item.fonte !== 'stain'), ...items],
      selezionate: [],
    }))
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
    <StepCard title="2 · DEPLOYMENT DELLE PERDITE">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label className={label} htmlFor="std-v2-periodo-dal">Periodo da</label>
          <input id="std-v2-periodo-dal" type="date" value={periodo.dal || ''} disabled={locked} onChange={event => set(current => ({ ...current, periodo: { ...(current.periodo || {}), dal: event.target.value } }))} className={input} />
        </div>
        <div>
          <label className={label} htmlFor="std-v2-periodo-al">Periodo a</label>
          <input id="std-v2-periodo-al" type="date" value={periodo.al || ''} disabled={locked} onChange={event => set(current => ({ ...current, periodo: { ...(current.periodo || {}), al: event.target.value } }))} className={input} />
        </div>
      </div>
      {periodo.dal && periodo.al && periodo.dal > periodo.al && <p role="alert" className="text-sm text-red-700">Il periodo finale precede quello iniziale</p>}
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

      {fonte === 'waste_rework' && (
        <WasteReworkPareto
          config={dati.waste_config}
          onConfigChange={config => set({ waste_config: config })}
          selected={vociWaste}
          onSelect={voci => set({ voci_waste: voci })}
          locked={locked}
          periodo={periodo}
        />
      )}

      {fonte === 'stain' && (
        <StainLoader meta={dati.stain} locked={locked} periodo={periodo} onLoad={(items, meta) => sostituisciStain(items, { stain: meta })} />
      )}

      {fonte === 'manuale' && !locked && (
        <ManualLossForm onAdd={row => set(current => ({ ...current, perdite: [...(current.perdite || []), row] }))} />
      )}

      {fonte !== 'waste_rework' && (perditeFonte.length === 0 ? (
        <div className="bg-gray-50 rounded-lg p-8 text-center text-sm text-gray-400">
          {fonte === 'stain' ? 'Nessuna perdita: carica i dati da STAIN.' : 'Nessuna perdita: inseriscile a mano.'}
        </div>
      ) : (
        <>
          <ParetoChart
            losses={perditeFonte.map(item => ({ id: item.id, label: item.label, value: num(item.value) || 0 }))}
            title="Pareto delle perdite"
            subtitle={fonte === 'stain' ? 'STAIN' : 'Inserimento manuale'}
            targetPercent={80}
            unit={unitaComune}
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

function StainLoader({ meta, onLoad, locked, periodo }) {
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
    const dal = periodo?.dal || ''
    const al = periodo?.al || ''
    if (!dal || !al) { setErrore('Indica il periodo da-a'); return }
    if (dal > al) { setErrore('Il periodo finale precede quello iniziale'); return }
    if (!form.linea) { setErrore('Seleziona la linea STAIN'); return }
    if (!form.tipi.length) { setErrore('Seleziona almeno un tipo di perdita'); return }
    setBusy(true)
    setErrore('')
    try {
      const res = await api.get('/stain/scarti', {
        params: { dal, al, linea: form.linea, tipi: [...form.tipi].sort().join(',') },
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
      onLoad(items, { ...form, dal, al, totale_kg: res.data?.totale_kg ?? null, caricato_il: new Date().toISOString() })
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
    <StepCard title="4 · OBIETTIVI DEL PROGETTO">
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
  const carl = dati.carl || {}
  const set = patch => updateStep(setKaizen, 'gemba', patch)
  const setPiano = patch => set(current => ({ ...current, piano: { ...(current.piano || {}), ...patch } }))
  const setCheck = (key, patch) => set(current => {
    const attuale = current.checklist || {}
    return { ...current, checklist: { ...attuale, [key]: { ...(attuale[key] || {}), ...patch } } }
  })

  return (
    <div className="space-y-6">
      <StepCard title="3 · GEMBA">
        <div className="border-l-4 border-blue-500 bg-blue-50 rounded-r-lg px-4 py-3">
          <h4 className="font-bold text-sm text-blue-900">Preparazione</h4>
        </div>
        <div>
          <label className={label} htmlFor="std-v2-gemba-scopo">Scopo del Gemba</label>
          <textarea id="std-v2-gemba-scopo" value={piano.purpose || ''} onChange={event => setPiano({ purpose: event.target.value })} rows={2} placeholder="Cosa vado a osservare e perché (fenomeno, area, condizione)" className={input} />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <span className={label}>Data e turno</span>
            <div className="grid grid-cols-[minmax(0,1fr)_8rem] gap-2">
              <input type="date" value={piano.schedule_data || ''} onChange={event => setPiano({ schedule_data: event.target.value })} aria-label="Data del Gemba" className={input} />
              <input value={piano.schedule_turno || ''} onChange={event => setPiano({ schedule_turno: event.target.value })} placeholder="Turno" aria-label="Turno" className={input} />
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

      <StepCard title="RIPRISTINO DELLE CONDIZIONI DI BASE">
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
      <StepCard title="6 · ANALISI DELLE CAUSE (RCA)">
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
      <StepCard title="6 · ANALISI DELLE CAUSE (RCA)">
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
            <label className={label} htmlFor="std-v2-rca-perdita">Perdita</label>
            <input id="std-v2-rca-perdita" value={current.perdita || ''} disabled={locked} onChange={event => rinominaPerdita(event.target.value)} placeholder="Descrivi la perdita da analizzare" className={input} />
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

      <StepCard title="ISHIKAWA">
        <IshikawaDiagram
          key={`ish-${current.id}-${version}`}
          effetto={effetto}
          rami={rami}
          onChange={data => setAnalisi({ effetto: data.effetto, rami: data.rami })}
        />
      </StepCard>

      <StepCard title="5 PERCHÉ E CAUSE RADICE">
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

      <StepCard title="CONTROMISURE">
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
  const [busy, setBusy] = useState(false)
  const [messaggio, setMessaggio] = useState('')

  const rows = obiettivi.map(obiettivo => {
    const riga = righe[obiettivo.id] || {}
    const start = obiettivo.start ?? ''
    return {
      id: obiettivo.id,
      label: obiettivo.perdita || 'Senza nome',
      kpi: obiettivo.kpi || '',
      start,
      target: obiettivo.target ?? '',
      attuale: riga.attuale ?? '',
      valore: riga.valore ?? '',
      automatico: riga.automatico === true,
      ...calcolaRisultato({ start, target: obiettivo.target, attuale: riga.attuale, valore: riga.valore }),
    }
  })
  const totale = rows.reduce((sum, row) => sum + (row.beneficio ?? 0), 0)
  const haBeneficio = rows.some(row => row.beneficio !== null)
  const costi = num(dati.costi)
  const netto = haBeneficio ? totale - (costi || 0) : null
  const stainRows = rows.filter(row => etichetteStain.has(row.label))

  const leggiStain = async () => {
    const baseGiorni = stain ? giorni(stain.dal, stain.al) : null
    const verificaGiorni = giorni(dati.verifica_dal, dati.verifica_al)
    if (!stain?.linea || !baseGiorni) { setMessaggio('Carica prima le perdite da STAIN nel Deployment.'); return }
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
      const fattore = baseGiorni / verificaGiorni
      set(current => {
        const next = { ...(current.righe || {}) }
        stainRows.forEach(row => {
          const trovato = pareto.find(item => [item.codice, item.causale].filter(Boolean).join(' - ') === row.label)
          const kg = trovato ? Number(trovato.kg) || 0 : 0
          next[row.id] = { ...(next[row.id] || {}), attuale: Math.round(kg * fattore * 100) / 100, automatico: true }
        })
        return { ...current, righe: next, letto_il: new Date().toISOString() }
      })
      setMessaggio(`Valori STAIN riportati alla durata della baseline (${baseGiorni} giorni).`)
    } catch (err) {
      setMessaggio(err.response?.data?.detail || 'Lettura STAIN non riuscita')
    } finally {
      setBusy(false)
    }
  }

  if (rows.length === 0) {
    return (
      <StepCard title="7 · RISULTATI E BENEFICI">
        <Empty>Aggiungi le righe negli Obiettivi.</Empty>
      </StepCard>
    )
  }

  return (
    <StepCard title="7 · RISULTATI E BENEFICI">
      {stainRows.length > 0 && (
        <div className="rounded-lg border bg-gray-50 p-3 space-y-3">
          <p className="text-sm font-medium">Dati automatici da STAIN</p>
          <div className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_auto] gap-3 items-end">
            <div>
              <label className={label} htmlFor="std-v2-ver-dal">Verifica da</label>
              <input id="std-v2-ver-dal" type="date" value={dati.verifica_dal || ''} disabled={locked || busy} onChange={event => set({ verifica_dal: event.target.value })} className={input} />
            </div>
            <div>
              <label className={label} htmlFor="std-v2-ver-al">Verifica a</label>
              <input id="std-v2-ver-al" type="date" value={dati.verifica_al || ''} disabled={locked || busy} onChange={event => set({ verifica_al: event.target.value })} className={input} />
            </div>
            <button type="button" onClick={leggiStain} disabled={locked || busy} className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-light disabled:opacity-50">
              {busy ? 'Lettura...' : 'Leggi da STAIN'}
            </button>
          </div>
          {messaggio && <p role="status" className="text-xs text-gray-600">{messaggio}</p>}
        </div>
      )}

      <div className="overflow-x-auto rounded-lg border">
        <table className="w-full text-sm min-w-[860px]">
          <thead className="bg-gray-50 text-xs uppercase text-gray-500">
            <tr>
              <th className="px-3 py-2 text-left">Perdita</th>
              <th className="px-3 py-2 text-left w-16">KPI</th>
              <th className="px-3 py-2 text-right w-24">Start</th>
              <th className="px-3 py-2 text-right w-24">Target</th>
              <th className="px-3 py-2 text-left w-32">Attuale</th>
              <th className="px-3 py-2 text-right w-24">Variazione</th>
              <th className="px-3 py-2 text-right w-28">Raggiungimento</th>
              <th className="px-3 py-2 text-left w-32">€ per unità</th>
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
                <td className="px-3 py-2 text-right tabular-nums text-gray-600">{row.variazione === null ? '—' : `${row.variazione > 0 ? '+' : ''}${fmt(row.variazione)}%`}</td>
                <td className={`px-3 py-2 text-right tabular-nums font-medium ${row.raggiungimento === null ? 'text-gray-400' : row.raggiungimento >= 100 ? 'text-green-700' : row.raggiungimento < 0 ? 'text-red-700' : 'text-gray-700'}`}>
                  {row.raggiungimento === null ? '—' : `${fmt(row.raggiungimento)}%`}
                </td>
                <td className="px-3 py-2">
                  <input type="number" min="0" step="any" value={row.valore} disabled={locked} onChange={event => setRiga(row.id, { valore: event.target.value })} aria-label={`Euro per unità ${row.label}`} className={input} />
                </td>
                <td className={`px-3 py-2 text-right tabular-nums font-medium ${row.beneficio > 0 ? 'text-green-700' : row.beneficio < 0 ? 'text-red-700' : 'text-gray-500'}`}>
                  {row.beneficio === null ? '—' : `${fmt(row.beneficio)} €`}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-gray-500">Beneficio = (start − attuale) × € per unità. Raggiungimento = riduzione ottenuta / riduzione prevista dal target.</p>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
        <div className="rounded-lg bg-gray-50 p-3">
          <div className="text-xs text-gray-500 uppercase">Beneficio totale</div>
          <div className="text-lg font-bold">{haBeneficio ? `${fmt(totale)} €` : '—'}</div>
        </div>
        <div>
          <label className={label} htmlFor="std-v2-costi">Costi implementazione €</label>
          <input id="std-v2-costi" type="number" min="0" step="any" value={dati.costi ?? ''} disabled={locked} onChange={event => set({ costi: event.target.value })} className={input} />
        </div>
        <div className="md:col-span-2">
          <label className={label} htmlFor="std-v2-costi-note">Descrizione dei costi</label>
          <input id="std-v2-costi-note" value={dati.costi_note || ''} disabled={locked} onChange={event => set({ costi_note: event.target.value })} className={input} />
        </div>
        <div className="rounded-lg bg-gray-50 p-3 md:col-span-4">
          <span className="text-xs text-gray-500 uppercase">Beneficio netto </span>
          <strong className={netto > 0 ? 'text-green-700' : netto < 0 ? 'text-red-700' : ''}>{netto === null ? '—' : `${fmt(netto)} €`}</strong>
        </div>
      </div>
      <div>
        <label className={label} htmlFor="std-v2-note-ris">Note</label>
        <textarea id="std-v2-note-ris" rows={2} value={dati.note || ''} disabled={locked} onChange={event => set({ note: event.target.value })} className={input} />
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

function StandardizzazioneStep({ kaizen, setKaizen, locked, persist }) {
  const dati = stepDati(kaizen, 'standardizzazione')
  const v2 = dati.standardizzazione_v2 || {}
  const standards = Array.isArray(v2.standards) ? v2.standards : []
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

  const handleCreated = async id => {
    const current = creating
    setCreating(null)
    const loaded = await loadDocuments()
    if (!current || !id) return
    const doc = (loaded || []).find(item => item._id === id)
    if (doc) addDocument(current.rowId, doc)
    else setErrore('Documento creato ma non collegato: collegalo dall’elenco.')
  }

  const initial = { titolo: creating?.titolo || '', reparto: kaizen.reparto || '', linea: kaizen.linea || '', macchina: kaizen.macchina || '' }

  return (
    <div className="space-y-6">
      <StepCard title="8 · STANDARDIZZAZIONE">
        {errore && <p role="alert" className="text-sm text-red-700">{errore}</p>}
        {standards.map(row => (
          <article key={row.id} className="rounded-lg border p-3 space-y-3">
            <div className="flex justify-end">
              {!locked && (
                <button type="button" onClick={() => { if (confirm('Rimuovere questo standard?')) setStandards(rows => rows.filter(item => item.id !== row.id)) }} className="rounded border border-gray-300 px-3 py-1 text-xs hover:bg-gray-50">
                  Rimuovi
                </button>
              )}
            </div>
            <div>
              <label className={label} htmlFor={`std-imp-${row.id}`}>Soluzione</label>
              <input id={`std-imp-${row.id}`} value={row.improvement || ''} disabled={locked} onChange={event => patch(row.id, { improvement: event.target.value })} className={input} />
            </div>
            <div>
              <label className={label} htmlFor={`std-chg-${row.id}`}>Standard introdotto o modifica richiesta</label>
              <textarea id={`std-chg-${row.id}`} rows={2} value={row.change || ''} disabled={locked} onChange={event => patch(row.id, { change: event.target.value })} className={input} />
            </div>
            {(row.documents || []).map(entry => (
              <div key={entry.id} className="flex items-center gap-2 min-w-0">
                <button type="button" onClick={() => setPreview(documents.find(doc => doc._id === entry.id) || null)} className="min-w-0 flex-1 truncate rounded border bg-gray-50 px-2 py-2 text-left text-sm text-primary hover:underline">
                  {entry.label || 'Documento collegato'}
                </button>
                {!locked && (
                  <button type="button" aria-label="Scollega documento" onClick={() => patch(row.id, { documents: row.documents.filter(item => item.id !== entry.id) })} className="rounded p-2 text-gray-500 hover:bg-gray-100">
                    <X size={14} />
                  </button>
                )}
              </div>
            ))}
            {!locked && (
              <div className="flex flex-wrap gap-2">
                <select
                  value=""
                  aria-label="Collega OPL o SOP"
                  onChange={event => addDocument(row.id, documents.find(doc => doc._id === event.target.value))}
                  className={`${input} flex-1`}
                >
                  <option value="">Collega una OPL o SOP esistente</option>
                  {documents.filter(doc => !(row.documents || []).some(entry => entry.id === doc._id)).map(doc => (
                    <option key={doc._id} value={doc._id}>{documentLabel(doc)}</option>
                  ))}
                </select>
                <button type="button" onClick={() => setCreating({ rowId: row.id, titolo: row.change || row.improvement || '', mode: 'choice' })} className="rounded-lg border border-primary px-3 py-2 text-sm font-medium text-primary hover:bg-gray-50">
                  + Nuova OPL / SOP
                </button>
              </div>
            )}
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
          onCreate={() => setCreating(current => ({ ...current, mode: 'nativa' }))}
          onImport={() => setCreating(current => ({ ...current, mode: 'import' }))}
          onSop={() => setCreating(current => ({ ...current, mode: 'sop' }))}
        />
      )}
      {creating?.mode === 'nativa' && <OplNativaModal initial={initial} onClose={() => setCreating(null)} onSaved={doc => handleCreated(doc?._id)} />}
      {creating?.mode === 'import' && <OplImportModal onClose={() => setCreating(null)} onImported={created => (created?.length ? handleCreated(created[0].id) : loadDocuments())} />}
      {creating?.mode === 'sop' && <SopUploadModal initial={initial} onClose={() => setCreating(null)} onSaved={doc => handleCreated(doc?.id)} />}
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
      <StepCard title="9 · ESPANSIONE ORIZZONTALE">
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
    <StepCard title="MP INFO · FACOLTATIVE">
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
