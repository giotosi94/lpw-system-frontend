import { useEffect, useMemo, useRef, useState } from 'react'
import { RefreshCw, Upload } from 'lucide-react'
import api from '../../services/api'
import { useAuth } from '../../context/AuthContext'
import ParetoChart from '../pillar/ParetoChart'

const RAGGRUPPAMENTI = [
  { value: 'desc_comp', label: 'Tipologia' },
  { value: 'centro_lavoro', label: 'Linea' },
  { value: 'chiave', label: 'Famiglia prodotto' },
  { value: 'prodotto', label: 'Prodotto' },
  { value: 'reparto', label: 'Reparto' },
  { value: 'mese', label: 'Mese' },
  { value: 'settimana', label: 'Settimana' },
  { value: 'tipo', label: 'Scarto / Rework' },
]

const MAX_CAMPI = 3
const campiDi = valore => String(valore || '').split(',').map(campo => campo.trim()).filter(campo => RAGGRUPPAMENTI.some(r => r.value === campo))

const FILTRI_INIZIALI = {
  raggruppa_per: 'desc_comp',
  tipo: '',
  desc_comp: [],
  prodotto: [],
  logica: 'and',
  chiave: [],
  linea: [],
  reparto: [],
  mese_da: '',
  mese_a: '',
  top: 15,
}

const formatKg = (valore) => {
  if (valore === null || valore === undefined) return '-'
  return Number(valore).toLocaleString('it-IT', { maximumFractionDigits: 1 })
}

const formatPct = (valore) => {
  if (valore === null || valore === undefined) return '-'
  return `${Number(valore).toLocaleString('it-IT', { maximumFractionDigits: 2 })}%`
}

const formatData = (valore) => {
  if (!valore) return '-'
  const data = new Date(valore)
  if (Number.isNaN(data.getTime())) return String(valore)
  return data.toLocaleString('it-IT', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

const CAMPI_SELEZIONE = ['desc_comp', 'prodotto', 'chiave', 'linea']
const MAX_VISIBILI = 150

function normalizzaFiltri(salvati) {
  const filtri = { ...FILTRI_INIZIALI, ...(salvati || {}) }
  CAMPI_SELEZIONE.forEach(campo => {
    if (!Array.isArray(filtri[campo])) filtri[campo] = []
  })
  if (!Array.isArray(filtri.reparto)) filtri.reparto = []
  return filtri
}

function costruisciParametri(filtri) {
  const params = {
    raggruppa_per: filtri.raggruppa_per,
    logica: filtri.logica,
    top: filtri.top,
  }
  if (filtri.tipo) params.tipo = filtri.tipo
  if (filtri.desc_comp.length > 0) params.desc_comp_sel = filtri.desc_comp.join('||')
  if (filtri.prodotto.length > 0) params.prodotto_sel = filtri.prodotto.join('||')
  if (filtri.chiave.length > 0) params.chiave_sel = filtri.chiave.join('||')
  if (filtri.linea.length > 0) params.linea_sel = filtri.linea.join('||')
  if (filtri.reparto.length > 0) params.reparto = filtri.reparto.join(',')
  if (filtri.mese_da) params.mese_da = filtri.mese_da
  if (filtri.mese_a) params.mese_a = filtri.mese_a
  return params
}

function Campo({ label, children, hint, className = '' }) {
  return (
    <div className={`min-w-0 ${className}`}>
      <label className="block text-xs font-bold text-gray-600 uppercase mb-1">{label}</label>
      {children}
      {hint && <p className="text-[11px] text-gray-400 mt-1">{hint}</p>}
    </div>
  )
}

function MultiSelect({ options, value, onChange, placeholder }) {
  const [aperto, setAperto] = useState(false)
  const [ricerca, setRicerca] = useState('')
  const [soloSelezionati, setSoloSelezionati] = useState(false)
  const contenitore = useRef(null)

  useEffect(() => {
    if (!aperto) return undefined
    const chiudiFuori = (evento) => {
      if (contenitore.current && !contenitore.current.contains(evento.target)) setAperto(false)
    }
    const chiudiConEsc = (evento) => {
      if (evento.key === 'Escape') setAperto(false)
    }
    document.addEventListener('mousedown', chiudiFuori)
    document.addEventListener('keydown', chiudiConEsc)
    return () => {
      document.removeEventListener('mousedown', chiudiFuori)
      document.removeEventListener('keydown', chiudiConEsc)
    }
  }, [aperto])

  const selezionati = useMemo(() => new Set(value), [value])

  const risultati = useMemo(() => {
    const termine = ricerca.trim().toLowerCase()
    let elenco = options
    if (termine) elenco = elenco.filter(opzione => opzione.toLowerCase().includes(termine))
    if (soloSelezionati) elenco = elenco.filter(opzione => selezionati.has(opzione))
    return elenco
  }, [options, ricerca, soloSelezionati, selezionati])

  const visibili = risultati.slice(0, MAX_VISIBILI)

  const alterna = (opzione) => {
    onChange(selezionati.has(opzione) ? value.filter(v => v !== opzione) : [...value, opzione])
  }

  const selezionaRisultati = () => onChange(Array.from(new Set([...value, ...risultati])))

  const deselezionaRisultati = () => {
    const daTogliere = new Set(risultati)
    onChange(value.filter(v => !daTogliere.has(v)))
  }

  const riepilogo = value.length === 0
    ? placeholder
    : value.length === 1
      ? value[0]
      : `${value.length} selezionati`

  return (
    <div ref={contenitore} className="relative">
      <div className="flex w-full items-center rounded-lg border bg-white">
        <button
          type="button"
          onClick={() => setAperto(prec => !prec)}
          aria-expanded={aperto}
          title={value.join(', ')}
          className={`min-w-0 flex-1 truncate px-3 py-2 text-left text-sm ${value.length === 0 ? 'text-gray-400' : 'text-gray-800'}`}
        >
          {riepilogo}
        </button>
        {value.length > 0 && (
          <button
            type="button"
            onClick={() => onChange([])}
            aria-label="Rimuovi tutte le selezioni"
            className="px-2 py-2 text-sm text-gray-400 hover:text-gray-700"
          >
            ×
          </button>
        )}
      </div>
      {aperto && (
        <div className="absolute left-0 right-0 z-30 mt-1 rounded-lg border bg-white shadow-lg">
          <div className="space-y-2 border-b p-2">
            <input
              autoFocus
              value={ricerca}
              onChange={(e) => setRicerca(e.target.value)}
              placeholder="Cerca..."
              className="w-full rounded-lg border px-3 py-1.5 text-sm"
            />
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <button type="button" onClick={selezionaRisultati} className="rounded border px-2 py-1 text-gray-600 hover:border-primary hover:text-primary">
                {ricerca.trim() ? `Seleziona i risultati (${risultati.length})` : 'Seleziona tutti'}
              </button>
              <button type="button" onClick={deselezionaRisultati} className="rounded border px-2 py-1 text-gray-600 hover:border-primary hover:text-primary">
                Deseleziona
              </button>
              <label className="ml-auto flex items-center gap-1 text-gray-600">
                <input type="checkbox" checked={soloSelezionati} onChange={(e) => setSoloSelezionati(e.target.checked)} />
                Solo selezionati ({value.length})
              </label>
            </div>
          </div>
          <ul className="max-h-60 overflow-y-auto py-1">
            {visibili.map(opzione => (
              <li key={opzione}>
                <label className="flex cursor-pointer items-start gap-2 px-3 py-1.5 text-sm hover:bg-gray-50">
                  <input type="checkbox" checked={selezionati.has(opzione)} onChange={() => alterna(opzione)} className="mt-0.5" />
                  <span className="min-w-0 break-words">{opzione}</span>
                </label>
              </li>
            ))}
            {risultati.length === 0 && <li className="px-3 py-2 text-xs text-gray-400">Nessun risultato</li>}
            {risultati.length > MAX_VISIBILI && (
              <li className="px-3 py-2 text-xs text-gray-400">Mostrati {MAX_VISIBILI} di {risultati.length}: affina la ricerca</li>
            )}
          </ul>
        </div>
      )}
    </div>
  )
}

export default function WasteReworkPareto({ items = [], config, onApply, onConfigChange, selected = [], onSelect, locked = false, periodo = null }) {
  const { isAdmin } = useAuth()
  const [filtri, setFiltri] = useState(() => normalizzaFiltri(config?.filtri))
  const [info, setInfo] = useState(null)
  const [opzioni, setOpzioni] = useState({ desc_comp: [], reparti: [], mesi: [], chiavi: [], linee: [], prodotti: [] })
  const [dati, setDati] = useState(null)
  const [caricamento, setCaricamento] = useState(false)
  const [errore, setErrore] = useState('')
  const [sincronizzando, setSincronizzando] = useState(false)
  const [versione, setVersione] = useState(0)
  const richiesta = useRef(0)
  const inputFile = useRef(null)
  const filtriEffettivi = periodo ? { ...filtri, mese_da: (periodo.dal || '').slice(0, 7), mese_a: (periodo.al || '').slice(0, 7) } : filtri
  const primoRender = useRef(true)

  const caricaMeta = async () => {
    try {
      const [infoRes, opzioniRes] = await Promise.all([
        api.get('/waste-rework/info'),
        api.get('/waste-rework/opzioni'),
      ])
      setInfo(infoRes.data)
      setOpzioni({ desc_comp: [], reparti: [], mesi: [], chiavi: [], linee: [], prodotti: [], ...opzioniRes.data })
    } catch (err) {
      setInfo({ sincronizzato: false })
      setErrore(err.response?.data?.detail || 'Impossibile leggere i dati Waste & Rework')
    }
  }

  useEffect(() => { caricaMeta() }, [])

  useEffect(() => {
    if (!info?.sincronizzato) return undefined
    const numero = ++richiesta.current
    const timer = setTimeout(async () => {
      setCaricamento(true)
      try {
        const res = await api.get('/waste-rework/pareto', { params: costruisciParametri(filtriEffettivi) })
        if (numero === richiesta.current) {
          setDati(res.data)
          setErrore('')
        }
      } catch (err) {
        if (numero === richiesta.current) {
          setErrore(err.response?.data?.detail || 'Errore nel calcolo del Pareto')
        }
      } finally {
        if (numero === richiesta.current) setCaricamento(false)
      }
    }, 400)
    return () => clearTimeout(timer)
  }, [filtri, info?.sincronizzato, versione, periodo?.dal, periodo?.al])

  useEffect(() => {
    if (primoRender.current) {
      primoRender.current = false
      return
    }
    if (onApply || !onConfigChange) return
    onConfigChange({ ...(config || {}), filtri, unita: 'kg' })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filtri])

  const aggiorna = (campo, valore) => setFiltri(prec => ({ ...prec, [campo]: valore }))

  const voceSelezionata = label => selected.includes(label)
  const alternaVoce = label => {
    if (!onSelect || locked) return
    onSelect(voceSelezionata(label) ? selected.filter(v => v !== label) : [...selected, label])
  }

  const alternaReparto = (reparto) => {
    setFiltri(prec => {
      const presente = prec.reparto.includes(reparto)
      return {
        ...prec,
        reparto: presente ? prec.reparto.filter(r => r !== reparto) : [...prec.reparto, reparto],
      }
    })
  }

  const sincronizza = async (evento) => {
    const file = evento.target.files?.[0]
    evento.target.value = ''
    if (!file) return
    if (!confirm(`Sostituire i dati Waste & Rework attuali con il file "${file.name}"?`)) return
    setSincronizzando(true)
    setErrore('')
    try {
      const formData = new FormData()
      formData.append('file', file)
      await api.post('/waste-rework/sync', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        timeout: 300000,
      })
      await caricaMeta()
      setVersione(n => n + 1)
    } catch (err) {
      if (err.response?.data?.detail) {
        setErrore(err.response.data.detail)
      } else {
        setErrore('La sincronizzazione non ha risposto in tempo: potrebbe essere ancora in corso. Attendi un minuto e ricarica la pagina.')
      }
    } finally {
      setSincronizzando(false)
    }
  }

  const applica = () => {
    if (!dati?.elementi?.length) return
    if (items.length > 0 && !confirm(`Il Loss Deployment contiene già ${items.length} categorie. Sostituirle con quelle di questo Pareto?`)) return
    const adesso = Date.now()
    const nuovi = dati.elementi.map((elemento, indice) => ({
      id: `wr_${adesso}_${indice}`,
      label: elemento.label,
      value: elemento.value,
      fonte: 'waste_rework',
    }))
    onApply(nuovi)
    onConfigChange({
      filtri,
      unita: 'kg',
      totale_kg: dati.totale_kg,
      totale_prodotto_kg: dati.totale_prodotto_kg,
      pct_su_prodotto: dati.pct_su_prodotto,
      estratto_il: new Date().toISOString(),
      file: info?.file || '',
      mese_da_dati: info?.mese_da || '',
      mese_a_dati: info?.mese_a || '',
    })
  }

  const campiGruppo = campiDi(filtri.raggruppa_per).length ? campiDi(filtri.raggruppa_per) : ['desc_comp']

  const alternaCampo = campo => {
    const attuali = campiGruppo
    let prossimi
    if (attuali.includes(campo)) {
      if (attuali.length === 1) return
      prossimi = attuali.filter(c => c !== campo)
    } else {
      if (attuali.length >= MAX_CAMPI) return
      prossimi = [...attuali, campo]
    }
    aggiorna('raggruppa_per', prossimi.join(','))
  }

  const titoloGruppo = campiGruppo.map(campo => RAGGRUPPAMENTI.find(r => r.value === campo)?.label || campo).join(' + ')

  const azzera = () => setFiltri({ ...FILTRI_INIZIALI })

  const soloNocciole = () => setFiltri(prec => ({
    ...prec,
    desc_comp: opzioni.desc_comp.map(d => d.desc_comp).filter(nome => /NOCC/i.test(nome)),
    raggruppa_per: 'desc_comp',
  }))

  const opzioniDescComp = useMemo(() => opzioni.desc_comp.map(d => d.desc_comp), [opzioni.desc_comp])
  const conProduzione = dati?.elementi?.some(e => e.pct_su_prodotto !== undefined)

  const intestazioneFonte = () => {
    if (!info?.sincronizzato) return 'Nessun file caricato'
    return `${info.file} - aggiornato il ${formatData(info.sincronizzato_il)} - dati dal ${info.mese_da || '?'} al ${info.mese_a || '?'}`
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-gray-50 px-3 py-2">
        <div className="min-w-0 text-xs text-gray-600">
          <div className="font-semibold text-gray-700">Fonte dati: Waste &amp; Rework</div>
          <div className="truncate">{intestazioneFonte()}</div>
          {info?.sincronizzato && (
            <div className="text-gray-400">
              {formatKg(info.righe_scarto)} righe di scarto/rework - {formatKg(info.righe_produzione)} righe di produzione
              {info.materiali_senza_chiave > 0 ? ` - ${info.materiali_senza_chiave} materiali senza chiave attrezzaggio` : ''}
            </div>
          )}
        </div>
        {isAdmin && (
          <div>
            <input ref={inputFile} type="file" accept=".xlsx,.xlsm" onChange={sincronizza} className="hidden" />
            <button
              type="button"
              onClick={() => inputFile.current?.click()}
              disabled={sincronizzando}
              className="flex items-center gap-2 rounded-lg bg-primary px-3 py-2 text-sm font-medium text-white hover:bg-primary-light disabled:opacity-50"
            >
              {sincronizzando ? <RefreshCw size={16} className="animate-spin" /> : <Upload size={16} />}
              {sincronizzando ? 'Sincronizzazione...' : 'Sincronizza da Excel'}
            </button>
          </div>
        )}
      </div>

      {sincronizzando && (
        <div className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs text-blue-800">
          Lettura del file in corso. Può richiedere circa un minuto: non chiudere la pagina.
        </div>
      )}

      {errore && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">{errore}</div>
      )}

      {!info?.sincronizzato ? (
        <div className="rounded-lg bg-gray-50 p-8 text-center text-sm text-gray-500">
          {isAdmin
            ? 'Carica il file Waste & Rework per generare il Pareto.'
            : 'I dati Waste & Rework non sono ancora stati caricati. Chiedi a un amministratore di sincronizzare il file.'}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
            <Campo label="Linea (centro di lavoro)" hint="Una o più linee.">
              <MultiSelect options={opzioni.linee} value={filtri.linea} onChange={(v) => aggiorna('linea', v)} placeholder="Tutte le linee" />
            </Campo>
            <Campo label="Raggruppa per (righe pivot)" hint={`Clicca le colonne nell'ordine voluto, massimo ${MAX_CAMPI}. Ogni barra del Pareto è una combinazione.`}>
              <div className="flex flex-wrap gap-1.5" role="group" aria-label="Colonne di raggruppamento">
                {RAGGRUPPAMENTI.map(r => {
                  const posizione = campiGruppo.indexOf(r.value)
                  const attivo = posizione >= 0
                  const bloccato = !attivo && campiGruppo.length >= MAX_CAMPI
                  return (
                    <button
                      key={r.value}
                      type="button"
                      onClick={() => alternaCampo(r.value)}
                      aria-pressed={attivo}
                      disabled={bloccato}
                      className={`flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium disabled:opacity-40 ${attivo ? 'border-primary bg-primary text-white' : 'bg-white text-gray-600 hover:border-primary hover:text-primary'}`}
                    >
                      {attivo && <span className="flex h-4 w-4 items-center justify-center rounded-full bg-white text-[10px] font-bold text-primary">{posizione + 1}</span>}
                      {r.label}
                    </button>
                  )
                })}
              </div>
            </Campo>
            <Campo label="Tipo">
              <select
                value={filtri.tipo}
                onChange={(e) => aggiorna('tipo', e.target.value)}
                className="w-full rounded-lg border px-3 py-2 text-sm"
              >
                <option value="">Scarto e rework</option>
                <option value="REW">Solo rework (REW)</option>
                <option value="SCA">Solo scarto (SCA)</option>
              </select>
            </Campo>
            <Campo label="Tipologia (Desc comp)" hint="Una o più tipologie.">
              <MultiSelect options={opzioniDescComp} value={filtri.desc_comp} onChange={(v) => aggiorna('desc_comp', v)} placeholder="Tutte le tipologie" />
            </Campo>
            <Campo label="Prodotto (descrizione)" hint="Uno o più prodotti.">
              <MultiSelect options={opzioni.prodotti} value={filtri.prodotto} onChange={(v) => aggiorna('prodotto', v)} placeholder="Tutti i prodotti" />
            </Campo>
            <Campo label="Tipologia e prodotto">
              <div className="flex gap-2">
                {[{ v: 'and', l: 'Entrambi (E)' }, { v: 'or', l: 'Uno dei due (O)' }].map(opzione => (
                  <button
                    key={opzione.v}
                    type="button"
                    onClick={() => aggiorna('logica', opzione.v)}
                    aria-pressed={filtri.logica === opzione.v}
                    className={`flex-1 rounded-lg border px-2 py-2 text-xs font-medium ${filtri.logica === opzione.v ? 'border-primary bg-primary text-white' : 'bg-white text-gray-600'}`}
                  >
                    {opzione.l}
                  </button>
                ))}
              </div>
            </Campo>
            <Campo label="Famiglia prodotto (chiave)" hint="Una o più famiglie.">
              <MultiSelect options={opzioni.chiavi} value={filtri.chiave} onChange={(v) => aggiorna('chiave', v)} placeholder="Tutte le famiglie" />
            </Campo>
            {!periodo && (
              <>
            <Campo label="Periodo dal">
              <select
                value={filtri.mese_da}
                onChange={(e) => aggiorna('mese_da', e.target.value)}
                className="w-full rounded-lg border px-3 py-2 text-sm"
              >
                <option value="">Dall'inizio</option>
                {opzioni.mesi.map(m => <option key={m} value={m}>{m}</option>)}
              </select>
            </Campo>
            <Campo label="Periodo al">
              <select
                value={filtri.mese_a}
                onChange={(e) => aggiorna('mese_a', e.target.value)}
                className="w-full rounded-lg border px-3 py-2 text-sm"
              >
                <option value="">Fino all'ultimo</option>
                {opzioni.mesi.map(m => <option key={m} value={m}>{m}</option>)}
              </select>
            </Campo>
              </>
            )}
            <Campo label="Reparto">
              <div className="flex flex-wrap gap-2">
                {opzioni.reparti.map(reparto => (
                  <button
                    key={reparto}
                    type="button"
                    onClick={() => alternaReparto(reparto)}
                    aria-pressed={filtri.reparto.includes(reparto)}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-medium ${filtri.reparto.includes(reparto) ? 'border-primary bg-primary text-white' : 'bg-white text-gray-600'}`}
                  >
                    {reparto}
                  </button>
                ))}
                {opzioni.reparti.length === 0 && <span className="text-xs text-gray-400">Nessun reparto</span>}
              </div>
            </Campo>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={soloNocciole} className="rounded-lg border bg-white px-3 py-1.5 text-xs font-medium text-gray-600 hover:border-primary hover:text-primary">
              Solo nocciole
            </button>
            <button type="button" onClick={azzera} className="rounded-lg border bg-white px-3 py-1.5 text-xs font-medium text-gray-600 hover:border-primary hover:text-primary">
              Azzera filtri
            </button>
            <label className="ml-auto flex items-center gap-2 text-xs text-gray-600">
              Voci nel grafico
              <select
                value={filtri.top}
                onChange={(e) => aggiorna('top', parseInt(e.target.value, 10))}
                className="rounded-lg border px-2 py-1 text-xs"
              >
                {[10, 15, 20, 30].map(n => <option key={n} value={n}>{n}</option>)}
              </select>
            </label>
          </div>

          {dati && (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <div className="rounded-lg bg-gray-50 p-3 text-center">
                <div className="text-xs uppercase text-gray-500">Scarto / rework</div>
                <div className="text-lg font-bold text-primary">{formatKg(dati.totale_kg)} kg</div>
              </div>
              <div className="rounded-lg bg-gray-50 p-3 text-center">
                <div className="text-xs uppercase text-gray-500">Produzione</div>
                <div className="text-lg font-bold text-gray-700">{formatKg(dati.totale_prodotto_kg)} kg</div>
              </div>
              <div className="rounded-lg bg-gray-50 p-3 text-center">
                <div className="text-xs uppercase text-gray-500">% su produzione</div>
                <div className="text-lg font-bold text-gray-700">{formatPct(dati.pct_su_prodotto)}</div>
              </div>
            </div>
          )}

          <div className={caricamento ? 'opacity-60 transition-opacity' : 'transition-opacity'}>
            {dati && dati.elementi.length === 0 ? (
              <div className="rounded-lg bg-gray-50 p-8 text-center text-sm text-gray-400">
                Nessun dato con questi filtri.
              </div>
            ) : dati ? (
              <ParetoChart
                losses={dati.elementi}
                title="Pareto Scarto e Rework"
                subtitle={`${titoloGruppo} - kg`}
                targetPercent={80}
                unit="kg"
              />
            ) : (
              <div className="rounded-lg bg-gray-50 p-8 text-center text-sm text-gray-400">Calcolo in corso...</div>
            )}
          </div>

          {dati && dati.elementi.length > 0 && (
            <div className="overflow-x-auto rounded-lg border">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 text-xs uppercase text-gray-500">
                  <tr>
                    {onSelect && <th className="px-3 py-2 text-left w-24">Seleziona</th>}
                    <th className="px-3 py-2 text-left">Voce</th>
                    <th className="px-3 py-2 text-right">kg</th>
                    <th className="px-3 py-2 text-right">% sul totale</th>
                    {conProduzione && <th className="px-3 py-2 text-right">Prodotto kg</th>}
                    {conProduzione && <th className="px-3 py-2 text-right">% su prodotto</th>}
                  </tr>
                </thead>
                <tbody>
                  {dati.elementi.map(elemento => (
                    <tr key={elemento.label} className={`border-t ${voceSelezionata(elemento.label) ? 'bg-emerald-50/60 font-semibold' : ''}`}>
                      {onSelect && (
                        <td className="px-3 py-1.5">
                          <input
                            type="checkbox"
                            checked={voceSelezionata(elemento.label)}
                            disabled={locked}
                            aria-label={`Seleziona ${elemento.label}`}
                            onChange={() => alternaVoce(elemento.label)}
                            className="w-4 h-4"
                          />
                        </td>
                      )}
                      <td className="px-3 py-1.5">{elemento.label}</td>
                      <td className="px-3 py-1.5 text-right font-semibold text-primary">{formatKg(elemento.value)}</td>
                      <td className="px-3 py-1.5 text-right text-gray-500">
                        {dati.totale_kg > 0 ? formatPct((elemento.value / dati.totale_kg) * 100) : '-'}
                      </td>
                      {conProduzione && <td className="px-3 py-1.5 text-right text-gray-500">{formatKg(elemento.prodotto_kg)}</td>}
                      {conProduzione && <td className="px-3 py-1.5 text-right text-gray-500">{formatPct(elemento.pct_su_prodotto)}</td>}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {onApply && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-yellow-200 bg-yellow-50 px-3 py-2">
            <p className="text-xs text-yellow-800">
              {config?.estratto_il
                ? `Ultimo Pareto salvato nel Loss Deployment: ${formatData(config.estratto_il)}, ${formatKg(config.totale_kg)} kg.`
                : 'Il Pareto mostrato qui non è ancora salvato nel Loss Deployment.'}
              {' '}Per fissare la baseline usa il pulsante e poi Salva il Kaizen.
            </p>
            <button
              type="button"
              onClick={applica}
              disabled={!dati || dati.elementi.length === 0 || caricamento}
              className="rounded-lg bg-primary px-3 py-2 text-sm font-medium text-white hover:bg-primary-light disabled:opacity-50"
            >
              Usa nel Loss Deployment
            </button>
          </div>
          )}
        </>
      )}
    </div>
  )
}
