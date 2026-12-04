import { useEffect, useMemo, useState } from 'react'
import { ChevronDown, ChevronRight, FileText, Plus, Trash2, X } from 'lucide-react'
import api from '../../services/api'
import { useAllConfigurations } from '../../hooks/useConfigurations'
import { useAuth } from '../../context/AuthContext'
import ActionPlanFormShared from '../ActionPlanFormShared'
import ActionPlanDetailPanel from '../ActionPlanDetailPanel'
import KaizenGantMasterPlan from './KaizenGantMasterPlan'
import KaizenAzioniList from './KaizenAzioniList'
import { dateOnly } from './MajorPlanMilestones'

const STATI_CHIUSI = ['Chiuso', 'Done', 'Completato', 'Cancelled', 'Annullato']

const VISTE = [
  { id: 'tabella', label: 'Tabella' },
  { id: 'masterplan', label: 'Master Plan' },
  { id: 'kanban', label: 'Kanban e calendario' },
]

const COLORI = [
  'bg-teal-50 text-teal-800',
  'bg-purple-50 text-purple-800',
  'bg-amber-50 text-amber-800',
  'bg-blue-50 text-blue-800',
  'bg-rose-50 text-rose-800',
  'bg-lime-50 text-lime-800',
]

const TIPI_VOCE = [
  { value: 'decisione', label: 'Decisione', badge: 'bg-blue-100 text-blue-700' },
  { value: 'vincolo', label: 'Vincolo', badge: 'bg-gray-200 text-gray-700' },
]

const KPI_VUOTO = { nome: '', unita: 'kg', baseline: '', attuale: '', obiettivo: '', aggiornato_il: '' }

const FILTRI_VUOTI = { testo: '', responsabile: '', stato: '', mie: false }

const GRIGLIA = 'grid grid-cols-[minmax(0,2.4fr)_minmax(0,1.2fr)_9rem_6.5rem_4rem_8rem] items-center gap-2'

const newId = () => globalThis.crypto?.randomUUID?.() || `${Date.now()}_${Math.random().toString(16).slice(2)}`

export function leggiProgetto(kaizen) {
  const dati = kaizen?.campi_custom?.progetto || {}
  const testo = (valore) => (typeof valore === 'string' ? valore : '')
  return {
    obiettivo: testo(dati.obiettivo),
    prossima_decisione: testo(dati.prossima_decisione),
    orizzonte: testo(dati.orizzonte),
    kpi: { ...KPI_VUOTO, ...(dati.kpi || {}) },
    decisioni: Array.isArray(dati.decisioni) ? dati.decisioni : [],
  }
}

export function parseNum(valore) {
  if (valore === null || valore === undefined) return null
  const testo = String(valore).replace(/\s/g, '')
  if (!testo) return null
  let pulito = testo
  if (testo.includes(',')) pulito = testo.replace(/\./g, '').replace(',', '.')
  else if (/^\d{1,3}(\.\d{3})+$/.test(testo)) pulito = testo.replace(/\./g, '')
  const numero = Number(pulito)
  return Number.isFinite(numero) ? numero : null
}

function formatNum(numero) {
  if (numero === null || numero === undefined) return '-'
  return Number(numero).toLocaleString('it-IT', { maximumFractionDigits: 2 })
}

export function calcolaProgresso(baseline, attuale, obiettivo) {
  if (baseline === null || attuale === null || obiettivo === null) return null
  const distanza = obiettivo - baseline
  if (distanza === 0) return null
  const valore = ((attuale - baseline) / distanza) * 100
  return Math.max(0, Math.min(100, valore))
}

function formatData(valore) {
  if (!valore) return ''
  const parti = String(valore).slice(0, 10).split('-')
  if (parti.length !== 3) return String(valore)
  return `${parti[2]}/${parti[1]}/${parti[0]}`
}

export function normalizzaGantt(gantt) {
  const anno = new Date().getFullYear()
  const base = gantt && typeof gantt === 'object' ? gantt : {}
  return {
    ...base,
    steps: Array.isArray(base.steps) ? base.steps : [],
    cells: base.cells && typeof base.cells === 'object' ? base.cells : {},
    start_year: base.start_year || anno,
    end_year: base.end_year || anno,
    start_date: base.start_date || new Date().toISOString().slice(0, 10),
    duration_count: base.duration_count || 12,
    granularity: base.granularity || 'month',
  }
}

export function raggruppaAttivita(plans, steps) {
  const ids = new Set(steps.map(step => step.id))
  return {
    gruppi: steps.map(step => ({ step, plans: plans.filter(plan => plan.gant_step_id === step.id) })),
    orfane: plans.filter(plan => !plan.gant_step_id || !ids.has(plan.gant_step_id)),
  }
}

export function filtraAttivita(plans, filtri, userId) {
  const testo = (filtri.testo || '').trim().toLowerCase()
  return plans.filter(plan => {
    if (testo && !`${plan.numero || ''} ${plan.titolo || ''}`.toLowerCase().includes(testo)) return false
    if (filtri.responsabile && plan.responsabile !== filtri.responsabile) return false
    if (filtri.stato && plan.stato !== filtri.stato) return false
    if (filtri.mie) {
      const mio = plan.responsabile_id === userId || (plan.partecipanti || []).some(item => item.id === userId)
      if (!userId || !mio) return false
    }
    return true
  })
}

export function attivitaPerGantt(plans, steps) {
  const ids = new Set(steps.map(step => step.id))
  const etichette = new Map(steps.map(step => [step.id, step.label]))
  return plans.map(plan => {
    const scadenza = dateOnly(plan.data_scadenza)
    return {
      id: `ap:${plan._id}`,
      sourceId: plan._id,
      type: plan.gantt_milestone ? 'Milestone' : 'Action Plan',
      stepId: ids.has(plan.gant_step_id) ? plan.gant_step_id : '',
      number: plan.numero || '',
      title: plan.titolo || plan.descrizione || 'Action Plan',
      description: plan.descrizione || '',
      owner: plan.responsabile || '',
      status: plan.stato || '',
      due: scadenza,
      dueSource: scadenza ? 'Action Plan · data_scadenza' : '',
      source: 'lpw',
      phaseLabel: etichette.get(plan.gant_step_id) || 'Non associata',
    }
  })
}

function Sezione({ titolo, riepilogo, apertaDefault = true, children }) {
  const [aperta, setAperta] = useState(apertaDefault)
  return (
    <section className="min-w-0 rounded-xl border bg-white shadow-sm">
      <button
        type="button"
        onClick={() => setAperta(prec => !prec)}
        aria-expanded={aperta}
        className="flex w-full items-center gap-2 px-4 py-3 text-left"
      >
        {aperta ? <ChevronDown size={18} className="text-gray-400" /> : <ChevronRight size={18} className="text-gray-400" />}
        <h2 className="text-sm font-bold uppercase text-primary">{titolo}</h2>
        {riepilogo && <span className="ml-auto text-xs text-gray-500">{riepilogo}</span>}
      </button>
      {aperta && <div className="min-w-0 border-t px-4 py-4">{children}</div>}
    </section>
  )
}

function CardTesto({ titolo, valore, onChange, segnaposto }) {
  return (
    <div className="min-w-0 rounded-xl border bg-white p-3 shadow-sm">
      <label className="mb-1 block text-xs font-bold uppercase text-primary">{titolo}</label>
      <textarea
        value={valore}
        onChange={(e) => onChange(e.target.value)}
        rows={3}
        placeholder={segnaposto}
        className="w-full resize-none rounded-lg border px-3 py-2 text-sm"
      />
    </div>
  )
}

function CardNumeroGuida({ kpi, onChange }) {
  const [aperto, setAperto] = useState(false)
  const baseline = parseNum(kpi.baseline)
  const attuale = parseNum(kpi.attuale)
  const obiettivo = parseNum(kpi.obiettivo)
  const progresso = calcolaProgresso(baseline, attuale, obiettivo)

  const casella = (campo, etichetta) => (
    <div className="min-w-0">
      <label className="mb-1 block text-xs font-medium text-gray-600">{etichetta}</label>
      <input
        value={kpi[campo] ?? ''}
        onChange={(e) => onChange(campo, e.target.value)}
        inputMode="decimal"
        className="w-full rounded-lg border px-2 py-1.5 text-sm"
      />
    </div>
  )

  return (
    <div className="min-w-0 rounded-xl border bg-white p-3 shadow-sm">
      <div className="flex items-start justify-between gap-2">
        <label className="block text-xs font-bold uppercase text-primary">Numero guida</label>
        <button type="button" onClick={() => setAperto(prec => !prec)} className="text-xs text-gray-500 underline">
          {aperto ? 'Chiudi' : 'Modifica'}
        </button>
      </div>
      <div className="mt-1 truncate text-sm text-gray-700">{kpi.nome || 'Non ancora definito'}</div>
      <div className="mt-1">
        <span className="text-2xl font-bold text-primary">{formatNum(attuale)}</span>
        <span className="text-xs text-gray-500"> {kpi.unita}</span>
      </div>
      {progresso !== null ? (
        <div className="mt-1">
          <div className="h-1.5 overflow-hidden rounded-full bg-gray-200">
            <div className="h-full bg-primary" style={{ width: `${progresso}%` }} />
          </div>
          <div className="mt-1 text-[11px] text-gray-500">
            {Math.round(progresso)}% verso l'obiettivo - partenza {formatNum(baseline)}, obiettivo {formatNum(obiettivo)}
          </div>
        </div>
      ) : (
        <div className="mt-1 text-[11px] text-gray-400">Baseline da validare</div>
      )}
      {aperto && (
        <div className="mt-3 space-y-2 border-t pt-3">
          <div className="grid grid-cols-3 gap-2">
            <div className="col-span-2 min-w-0">
              <label className="mb-1 block text-xs font-medium text-gray-600">Indicatore</label>
              <input
                value={kpi.nome || ''}
                onChange={(e) => onChange('nome', e.target.value)}
                placeholder="es. Sacco verde nocciole al mese"
                className="w-full rounded-lg border px-2 py-1.5 text-sm"
              />
            </div>
            <div className="min-w-0">
              <label className="mb-1 block text-xs font-medium text-gray-600">Unità</label>
              <input
                value={kpi.unita || ''}
                onChange={(e) => onChange('unita', e.target.value)}
                className="w-full rounded-lg border px-2 py-1.5 text-sm"
              />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {casella('baseline', 'Partenza')}
            {casella('attuale', 'Attuale')}
            {casella('obiettivo', 'Obiettivo')}
          </div>
          {kpi.aggiornato_il && <div className="text-[11px] text-gray-400">Attuale aggiornato il {formatData(kpi.aggiornato_il)}</div>}
        </div>
      )}
    </div>
  )
}

function Decisioni({ voci, onChange }) {
  const [tipo, setTipo] = useState('decisione')
  const [testo, setTesto] = useState('')

  const aggiungi = () => {
    if (!testo.trim()) return
    onChange([...voci, { id: newId(), tipo, testo: testo.trim() }])
    setTesto('')
  }

  return (
    <div>
      <div className="mb-3 flex flex-wrap gap-2">
        <select value={tipo} onChange={(e) => setTipo(e.target.value)} aria-label="Tipo di voce" className="rounded-lg border bg-white px-3 py-2 text-sm">
          {TIPI_VOCE.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
        </select>
        <input
          value={testo}
          onChange={(e) => setTesto(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); aggiungi() } }}
          placeholder="Scrivi e premi Invio"
          className="min-w-[160px] flex-1 rounded-lg border px-3 py-2 text-sm"
        />
        <button
          type="button"
          onClick={aggiungi}
          disabled={!testo.trim()}
          className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-light disabled:opacity-50"
        >
          Aggiungi
        </button>
      </div>
      {voci.length === 0 ? (
        <div className="rounded-lg bg-gray-50 p-4 text-center text-sm text-gray-400">Nessuna voce.</div>
      ) : (
        <ul className="space-y-2">
          {voci.map(voce => {
            const info = TIPI_VOCE.find(t => t.value === voce.tipo) || TIPI_VOCE[0]
            return (
              <li key={voce.id} className="flex items-start gap-2 rounded-lg border bg-white p-2 text-sm">
                <span className={`mt-0.5 rounded-full px-2 py-0.5 text-[11px] font-medium ${info.badge}`}>{info.label}</span>
                <span className="min-w-0 flex-1 break-words">{voce.testo}</span>
                <button
                  type="button"
                  onClick={() => onChange(voci.filter(v => v.id !== voce.id))}
                  aria-label="Elimina voce"
                  className="text-gray-400 hover:text-red-500"
                >
                  <X size={16} />
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

function RigaAttivita({ plan, steps, statiConfig, oggi, onOpen, onStato, onSposta, onMilestone }) {
  const chiuso = STATI_CHIUSI.includes(plan.stato)
  const scadenza = plan.data_scadenza ? String(plan.data_scadenza).slice(0, 10) : ''
  const inRitardo = !chiuso && scadenza && scadenza < oggi
  const etichetteStato = statiConfig.map(stato => stato.label)
  const opzioniStato = plan.stato && !etichetteStato.includes(plan.stato) ? [plan.stato, ...etichetteStato] : etichetteStato
  const allegati = Array.isArray(plan.allegati) ? plan.allegati.length : 0

  return (
    <div role="row" className={`${GRIGLIA} border-t px-3 py-1.5 text-sm hover:bg-gray-50`}>
      <div className="flex min-w-0 items-center gap-2">
        <button
          type="button"
          onClick={() => onMilestone(plan)}
          aria-pressed={!!plan.gantt_milestone}
          aria-label="Milestone o gate"
          title="Milestone o gate: compare come rombo nel Master Plan"
          className="flex h-5 w-5 shrink-0 items-center justify-center"
        >
          <span className={`block h-3 w-3 rotate-45 border ${plan.gantt_milestone ? 'border-amber-600 bg-amber-500' : 'border-gray-300 bg-white hover:border-amber-500'}`} />
        </button>
        <button type="button" onClick={() => onOpen(plan)} className="min-w-0 truncate text-left hover:underline" title={plan.titolo}>
          {plan.titolo || 'Senza titolo'}
        </button>
        {plan.numero && <span className="shrink-0 text-[11px] text-gray-400">{plan.numero}</span>}
      </div>
      <div className="truncate text-gray-700" title={plan.responsabile || ''}>{plan.responsabile || '-'}</div>
      <select
        value={plan.stato || ''}
        onChange={(e) => onStato(plan, e.target.value)}
        aria-label="Stato"
        className={`w-full rounded-full border px-2 py-0.5 text-xs ${chiuso ? 'border-green-300 bg-green-50 text-green-800' : 'bg-gray-50 text-gray-700'}`}
      >
        {opzioniStato.map(stato => <option key={stato} value={stato}>{stato}</option>)}
      </select>
      <div className={inRitardo ? 'font-medium text-red-600' : 'text-gray-700'}>{scadenza ? formatData(scadenza) : 'Da definire'}</div>
      <div className="flex items-center gap-1 text-xs text-gray-500">
        <FileText size={13} />
        {allegati > 0 ? allegati : '-'}
      </div>
      <select
        value={plan.gant_step_id && steps.some(step => step.id === plan.gant_step_id) ? plan.gant_step_id : ''}
        onChange={(e) => onSposta(plan, e.target.value)}
        aria-label="Sposta in un altro gruppo"
        className="w-full truncate rounded border bg-white px-1 py-0.5 text-xs text-gray-600"
      >
        <option value="">Senza gruppo</option>
        {steps.map(step => <option key={step.id} value={step.id}>{step.label}</option>)}
      </select>
    </div>
  )
}

function BloccoGruppo({ titolo, colore, step, plans, aperto, onToggle, onAdd, onRename, onDelete, children }) {
  return (
    <div className="border-t first:border-t-0">
      <div className={`flex flex-wrap items-center gap-2 px-3 py-2 ${colore}`}>
        <button type="button" onClick={onToggle} aria-expanded={aperto} aria-label={aperto ? 'Comprimi il gruppo' : 'Espandi il gruppo'}>
          {aperto ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
        </button>
        {step ? (
          <input
            key={`${step.id}-${step.label}`}
            defaultValue={step.label}
            onBlur={(e) => {
              const nuovo = e.target.value.trim()
              if (nuovo && nuovo !== step.label) onRename(step.id, nuovo)
              else e.target.value = step.label
            }}
            onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }}
            aria-label="Nome del gruppo"
            className="min-w-[8rem] flex-1 rounded bg-transparent text-sm font-bold outline-none focus:bg-white focus:px-1"
          />
        ) : (
          <span className="min-w-[8rem] flex-1 text-sm font-bold">{titolo}</span>
        )}
        <span className="text-xs opacity-75">{plans.length} attività</span>
        <button
          type="button"
          onClick={() => onAdd(step ? step.id : '')}
          className="flex items-center gap-1 rounded border bg-white px-2 py-1 text-xs font-medium text-gray-700 hover:border-primary"
        >
          <Plus size={12} /> Aggiungi attività
        </button>
        {step && (
          <button type="button" onClick={() => onDelete(step)} aria-label="Elimina il gruppo" title="Elimina il gruppo" className="text-gray-500 hover:text-red-600">
            <Trash2 size={14} />
          </button>
        )}
      </div>
      {aperto && children}
    </div>
  )
}

export function TabellaAttivita({ gruppi, orfane, steps, statiConfig, oggi, filtriAttivi, handlers }) {
  const [chiusi, setChiusi] = useState({})
  const [nuovo, setNuovo] = useState(false)
  const [nome, setNome] = useState('')
  const alterna = (chiave) => setChiusi(prec => ({ ...prec, [chiave]: !prec[chiave] }))
  const righe = (plans) => plans.map(plan => (
    <RigaAttivita
      key={plan._id}
      plan={plan}
      steps={steps}
      statiConfig={statiConfig}
      oggi={oggi}
      onOpen={handlers.onOpen}
      onStato={handlers.onStato}
      onSposta={handlers.onSposta}
      onMilestone={handlers.onMilestone}
    />
  ))
  const vuota = (testo) => <div className="border-t px-3 py-3 text-center text-xs text-gray-400">{testo}</div>
  const totale = gruppi.reduce((somma, gruppo) => somma + gruppo.plans.length, 0) + orfane.length

  const creaGruppo = async () => {
    const ok = await handlers.onNuovoGruppo(nome.trim())
    if (ok !== false) {
      setNome('')
      setNuovo(false)
    }
  }

  return (
    <div className="space-y-3">
      <div className="overflow-x-auto rounded-lg border">
        <div className="min-w-[760px]">
          <div role="row" className={`${GRIGLIA} bg-gray-50 px-3 py-2 text-xs font-bold uppercase text-gray-500`}>
            <div className="pl-7">Attività</div>
            <div>Responsabile</div>
            <div>Stato</div>
            <div>Scadenza</div>
            <div>Allegati</div>
            <div>Gruppo</div>
          </div>
          {gruppi.map(({ step, plans }, indice) => (
            <BloccoGruppo
              key={step.id}
              colore={COLORI[indice % COLORI.length]}
              step={step}
              plans={plans}
              aperto={!chiusi[step.id]}
              onToggle={() => alterna(step.id)}
              onAdd={handlers.onAdd}
              onRename={handlers.onRenameGruppo}
              onDelete={handlers.onDeleteGruppo}
            >
              {plans.length === 0 ? vuota(filtriAttivi ? 'Nessuna attività con questi filtri' : 'Nessuna attività in questo gruppo') : righe(plans)}
            </BloccoGruppo>
          ))}
          {(orfane.length > 0 || gruppi.length === 0) && (
            <BloccoGruppo
              titolo={gruppi.length === 0 ? 'Attività' : 'Senza gruppo'}
              colore="bg-gray-100 text-gray-700"
              step={null}
              plans={orfane}
              aperto={!chiusi.orfane}
              onToggle={() => alterna('orfane')}
              onAdd={handlers.onAdd}
            >
              {orfane.length === 0 ? vuota(filtriAttivi ? 'Nessuna attività con questi filtri' : 'Nessuna attività. Crea la prima con Aggiungi attività.') : righe(orfane)}
            </BloccoGruppo>
          )}
        </div>
      </div>

      {nuovo ? (
        <div className="flex flex-wrap items-center gap-2">
          <input
            autoFocus
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') creaGruppo(); if (e.key === 'Escape') setNuovo(false) }}
            placeholder="Nome del gruppo"
            aria-label="Nome del nuovo gruppo"
            className="min-w-[200px] flex-1 rounded-lg border px-3 py-2 text-sm"
          />
          <button type="button" onClick={creaGruppo} disabled={!nome.trim()} className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-light disabled:opacity-50">
            Crea gruppo
          </button>
          <button type="button" onClick={() => { setNuovo(false); setNome('') }} className="rounded-lg border px-4 py-2 text-sm text-gray-600">
            Annulla
          </button>
        </div>
      ) : (
        <button type="button" onClick={() => setNuovo(true)} className="flex items-center gap-1 rounded-lg border bg-white px-3 py-2 text-sm font-medium text-gray-700 hover:border-primary">
          <Plus size={14} /> Nuovo gruppo
        </button>
      )}
      {totale === 0 && gruppi.length === 0 && (
        <p className="text-xs text-gray-400">I gruppi sono aree di lavoro libere: sono le stesse righe del Master Plan.</p>
      )}
    </div>
  )
}

export default function ProgettoView({ kaizen, setKaizen, kaizenId, onSaveGantt, collegati, analisi, anagrafica }) {
  const { user } = useAuth()
  const { configs } = useAllConfigurations()
  const statiConfig = configs?.stato_ap || []
  const { obiettivo, prossima_decisione: prossimaDecisione, orizzonte, kpi, decisioni } = leggiProgetto(kaizen)

  const [vista, setVista] = useState('tabella')
  const [plans, setPlans] = useState([])
  const [caricamento, setCaricamento] = useState(true)
  const [errore, setErrore] = useState('')
  const [filtri, setFiltri] = useState(FILTRI_VUOTI)
  const [form, setForm] = useState(null)
  const [selezionato, setSelezionato] = useState(null)

  const gantt = useMemo(() => normalizzaGantt(kaizen?.gant_master_plan), [kaizen?.gant_master_plan])
  const steps = gantt.steps
  const oggi = new Date().toISOString().slice(0, 10)

  const caricaPlans = async () => {
    setCaricamento(true)
    try {
      const res = await api.get(`/kaizens/${kaizenId}/action-plans`)
      setPlans(Array.isArray(res.data) ? res.data : [])
      setErrore('')
    } catch (err) {
      setErrore(err.response?.data?.detail || 'Impossibile caricare le attività')
    } finally {
      setCaricamento(false)
    }
  }

  useEffect(() => { caricaPlans() }, [kaizenId, vista])

  const scrivi = (patch) => {
    setKaizen(prev => {
      const attuale = leggiProgetto(prev)
      return {
        ...prev,
        campi_custom: {
          ...(prev.campi_custom || {}),
          progetto: { ...(prev.campi_custom?.progetto || {}), ...attuale, ...patch },
        },
      }
    })
  }

  const aggiornaKpi = (campo, valore) => {
    const prossimo = { ...kpi, [campo]: valore }
    if (campo === 'attuale') prossimo.aggiornato_il = new Date().toISOString().slice(0, 10)
    scrivi({ kpi: prossimo })
  }

  const salvaGantt = async (nuovo, messaggio) => {
    const ok = await onSaveGantt(nuovo)
    if (!ok) alert(messaggio)
    return ok
  }

  const nuovoGruppo = (nome) => {
    const numero = steps.length + 1
    const step = {
      id: `s${Date.now()}`,
      num: numero,
      label: nome || `Gruppo ${numero}`,
      planned: { start: null, end: null },
      completed: { start: null, end: null },
    }
    return salvaGantt({ ...gantt, steps: [...steps, step] }, 'Errore nella creazione del gruppo')
  }

  const rinominaGruppo = (stepId, nome) =>
    salvaGantt({ ...gantt, steps: steps.map(step => (step.id === stepId ? { ...step, label: nome } : step)) }, 'Errore nel salvataggio del nome')

  const eliminaGruppo = (step) => {
    const quante = plans.filter(plan => plan.gant_step_id === step.id).length
    const avviso = quante > 0
      ? `Eliminare il gruppo "${step.label}"?\n\nLe ${quante} attività restano nel progetto, nella sezione Senza gruppo.`
      : `Eliminare il gruppo "${step.label}"?`
    if (!confirm(avviso)) return
    const celle = { ...gantt.cells }
    Object.keys(celle).forEach(chiave => { if (chiave.startsWith(`${step.id}_`)) delete celle[chiave] })
    const restanti = steps.filter(item => item.id !== step.id).map((item, indice) => ({ ...item, num: indice + 1 }))
    salvaGantt({ ...gantt, steps: restanti, cells: celle }, 'Errore nell\'eliminazione del gruppo')
  }

  const aggiorna = async (plan, payload, messaggio) => {
    try {
      await api.put(`/action-plans/${plan._id}`, payload)
      await caricaPlans()
    } catch (err) {
      alert(`${messaggio}: ${err.response?.data?.detail || err.message}`)
    }
  }

  const cambiaStato = async (plan, stato) => {
    try {
      await api.patch(`/action-plans/${plan._id}/stato`, { stato })
      await caricaPlans()
    } catch (err) {
      alert('Errore cambio stato: ' + (err.response?.data?.detail || err.message))
    }
  }

  const sposta = (plan, stepId) => aggiorna(plan, { gant_step_id: stepId }, 'Errore nello spostamento')
  const alternaMilestone = (plan) => aggiorna(plan, { gantt_milestone: !plan.gantt_milestone }, 'Errore nel salvataggio')

  const eliminaPlan = async (plan) => {
    if (!confirm(`ELIMINA ${plan.numero}?\n\nQuesto rimuove l'Action Plan in modo permanente. Conferma solo se sei sicuro.`)) return
    try {
      await api.delete(`/action-plans/${plan._id}`)
      await caricaPlans()
    } catch (err) {
      alert('Errore: ' + (err.response?.data?.detail || err.message))
    }
  }

  const annullaPlan = async (plan) => {
    const motivo = prompt(`Annullare l'Action Plan "${plan.numero} - ${plan.titolo}"?\n\nInserisci il motivo (obbligatorio):`)
    if (!motivo || !motivo.trim()) return
    try {
      await api.post(`/action-plans/${plan._id}/cancel`, {
        reason: motivo.trim(),
        user: user?.full_name || user?.username || 'Default User',
      })
      await caricaPlans()
    } catch (err) {
      alert('Errore annullamento: ' + (err.response?.data?.detail || err.message))
    }
  }

  const ripristinaPlan = async (plan) => {
    if (!confirm(`Ripristinare l'Action Plan "${plan.numero}"?`)) return
    try {
      await api.post(`/action-plans/${plan._id}/restore`)
      await caricaPlans()
    } catch (err) {
      alert('Errore ripristino: ' + (err.response?.data?.detail || err.message))
    }
  }

  const dopoSalvataggio = async (salvato) => {
    const stepId = form?.stepId || ''
    const nuova = !form?.plan
    setForm(null)
    if (nuova && stepId && salvato?._id && salvato.gant_step_id !== stepId) {
      try {
        await api.put(`/action-plans/${salvato._id}`, { gant_step_id: stepId })
      } catch {
        alert('Attività creata, ma non assegnata al gruppo. Non ricrearla: usa la colonna Gruppo nella tabella.')
      }
    }
    await caricaPlans()
  }

  const filtrate = useMemo(() => filtraAttivita(plans, filtri, user?.id), [plans, filtri, user?.id])
  const { gruppi, orfane } = useMemo(() => raggruppaAttivita(filtrate, steps), [filtrate, steps])
  const responsabili = useMemo(() => [...new Set(plans.map(plan => plan.responsabile).filter(Boolean))].sort(), [plans])
  const completate = plans.filter(plan => STATI_CHIUSI.includes(plan.stato)).length
  const filtriAttivi = Boolean(filtri.testo || filtri.responsabile || filtri.stato || filtri.mie)
  const attivitaGantt = useMemo(() => attivitaPerGantt(plans, steps), [plans, steps])
  const nPareto = Array.isArray(kaizen?.loss_pareto?.items) ? kaizen.loss_pareto.items.length : 0

  const handlers = {
    onOpen: setSelezionato,
    onStato: cambiaStato,
    onSposta: sposta,
    onMilestone: alternaMilestone,
    onAdd: (stepId) => setForm({ plan: null, stepId }),
    onNuovoGruppo: nuovoGruppo,
    onRenameGruppo: rinominaGruppo,
    onDeleteGruppo: eliminaGruppo,
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 rounded-xl border bg-white px-4 py-2 text-sm shadow-sm">
        <span className="text-gray-600">
          <span className="font-semibold text-gray-800">Coordinatore:</span> {kaizen?.team_leader_nome || 'Non assegnato'}
        </span>
        <label className="flex min-w-0 items-center gap-2 text-gray-600">
          <span className="font-semibold text-gray-800">Orizzonte:</span>
          <input
            value={orizzonte}
            onChange={(e) => scrivi({ orizzonte: e.target.value })}
            placeholder="es. campagna 2027"
            className="min-w-[10rem] rounded border border-transparent px-1 py-0.5 text-sm hover:border-gray-300 focus:border-primary"
          />
        </label>
      </div>

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
        <CardTesto titolo="Obiettivo" valore={obiettivo} onChange={(valore) => scrivi({ obiettivo: valore })} segnaposto="Cosa vogliamo ottenere, in una frase." />
        <CardNumeroGuida kpi={kpi} onChange={aggiornaKpi} />
        <CardTesto titolo="Prossima decisione" valore={prossimaDecisione} onChange={(valore) => scrivi({ prossima_decisione: valore })} segnaposto="Cosa va deciso per andare avanti, e da chi." />
      </div>

      <Sezione titolo="Dati e Pareto" apertaDefault={false} riepilogo={nPareto > 0 ? `${nPareto} voci nel Pareto` : undefined}>
        {analisi}
      </Sezione>

      <section className="min-w-0 rounded-xl border bg-white p-4 shadow-sm">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border bg-white p-0.5" role="group" aria-label="Vista delle attività">
            {VISTE.map(voce => (
              <button
                key={voce.id}
                type="button"
                onClick={() => setVista(voce.id)}
                aria-pressed={vista === voce.id}
                className={`rounded-md px-3 py-1.5 text-sm font-medium ${vista === voce.id ? 'bg-primary text-white' : 'text-gray-600 hover:bg-gray-50'}`}
              >
                {voce.label}
              </button>
            ))}
          </div>
          <span className="text-xs italic text-gray-500">Stesse attività, viste diverse</span>
          {vista === 'tabella' && plans.length > 0 && <span className="text-xs text-gray-500">{completate} di {plans.length} completate</span>}
          <button
            type="button"
            onClick={() => setForm({ plan: null, stepId: '' })}
            className="ml-auto flex items-center gap-1 rounded-lg bg-primary px-3 py-2 text-sm font-medium text-white hover:bg-primary-light"
          >
            <Plus size={14} /> Aggiungi attività
          </button>
        </div>

        {errore && <div className="mb-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">{errore}</div>}

        {vista === 'tabella' && (
          <>
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <input
                value={filtri.testo}
                onChange={(e) => setFiltri(prec => ({ ...prec, testo: e.target.value }))}
                placeholder="Cerca attività..."
                aria-label="Cerca attività"
                className="min-w-[160px] flex-1 rounded-lg border px-3 py-1.5 text-sm"
              />
              <select value={filtri.responsabile} onChange={(e) => setFiltri(prec => ({ ...prec, responsabile: e.target.value }))} aria-label="Filtra per responsabile" className="rounded-lg border bg-white px-2 py-1.5 text-sm">
                <option value="">Responsabile</option>
                {responsabili.map(nome => <option key={nome} value={nome}>{nome}</option>)}
              </select>
              <select value={filtri.stato} onChange={(e) => setFiltri(prec => ({ ...prec, stato: e.target.value }))} aria-label="Filtra per stato" className="rounded-lg border bg-white px-2 py-1.5 text-sm">
                <option value="">Stato</option>
                {statiConfig.map(stato => <option key={stato._id || stato.label} value={stato.label}>{stato.label}</option>)}
              </select>
              <label className="flex items-center gap-1 text-sm text-gray-600">
                <input type="checkbox" checked={filtri.mie} onChange={(e) => setFiltri(prec => ({ ...prec, mie: e.target.checked }))} />
                Solo mie
              </label>
              {filtriAttivi && (
                <button type="button" onClick={() => setFiltri(FILTRI_VUOTI)} className="rounded border px-2 py-1 text-xs text-gray-600 hover:bg-gray-100">
                  Azzera
                </button>
              )}
            </div>
            {caricamento && plans.length === 0 ? (
              <div className="p-8 text-center text-sm text-gray-400">Caricamento...</div>
            ) : (
              <TabellaAttivita
                gruppi={gruppi}
                orfane={orfane}
                steps={steps}
                statiConfig={statiConfig}
                oggi={oggi}
                filtriAttivi={filtriAttivi}
                handlers={handlers}
              />
            )}
          </>
        )}

        {vista === 'masterplan' && (
          <KaizenGantMasterPlan
            key={kaizen?._id || kaizenId}
            kaizen={kaizen}
            value={gantt}
            onChange={onSaveGantt}
            activities={attivitaGantt}
            activitiesLoading={caricamento}
            activitiesError={errore}
            onRefreshActivities={caricaPlans}
            onOpenActivityPhase={() => setVista('tabella')}
          />
        )}

        {vista === 'kanban' && (
          <KaizenAzioniList
            kaizen={kaizen}
            kaizenId={kaizenId}
            kaizenNumero={kaizen?.numero}
            onUpdate={() => {}}
          />
        )}
      </section>

      <Sezione titolo="Decisioni, vincoli e Kaizen collegati" apertaDefault={false} riepilogo={decisioni.length > 0 ? `${decisioni.length} voci` : undefined}>
        <Decisioni voci={decisioni} onChange={(voci) => scrivi({ decisioni: voci })} />
        <div className="mt-6 border-t pt-4">{collegati}</div>
      </Sezione>

      <Sezione titolo="Team e anagrafica" apertaDefault={false}>{anagrafica}</Sezione>

      <p className="text-xs text-gray-500">Obiettivo, numero guida, decisioni e orizzonte si confermano con Salva in alto. Attività, gruppi e Master Plan si salvano subito.</p>

      {form && (
        <ActionPlanFormShared
          plan={form.plan}
          prefilledKaizen={{ kaizen_id: kaizenId, kaizen_numero: kaizen?.numero }}
          prefilledParent={form.plan ? null : {
            gant_step_id: form.stepId || null,
            reparto: kaizen?.reparto || '',
            linea: kaizen?.linea || '',
            macchina: kaizen?.macchina || '',
            pillar_id: kaizen?.pillar_id || null,
          }}
          onClose={() => setForm(null)}
          onSaved={dopoSalvataggio}
        />
      )}

      {selezionato && (
        <ActionPlanDetailPanel
          plan={selezionato}
          onClose={() => setSelezionato(null)}
          onUpdated={caricaPlans}
          onEdit={(plan) => { setSelezionato(null); setForm({ plan, stepId: plan.gant_step_id || '' }) }}
          onCancel={async (plan) => { await annullaPlan(plan); setSelezionato(null) }}
          onRestore={async (plan) => { await ripristinaPlan(plan); setSelezionato(null) }}
          onDelete={async () => { await eliminaPlan(selezionato); setSelezionato(null) }}
        />
      )}
    </div>
  )
}
