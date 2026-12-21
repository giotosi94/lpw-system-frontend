import { useEffect, useMemo, useRef, useState } from 'react'
import { ChevronDown, ChevronRight, GripVertical, RefreshCw, Upload, X } from 'lucide-react'
import api from '../../services/api'
import { useAuth } from '../../context/AuthContext'
import ParetoChart from '../pillar/ParetoChart'

const CAMPI = [
  { value: 'centro_lavoro', label: 'Linea' },
  { value: 'desc_comp', label: 'Tipologia' },
  { value: 'prodotto', label: 'Prodotto' },
  { value: 'chiave', label: 'Famiglia prodotto' },
  { value: 'reparto', label: 'Reparto' },
  { value: 'tipo', label: 'Scarto / Rework' },
  { value: 'mese', label: 'Mese' },
  { value: 'settimana', label: 'Settimana' },
]

const ZONE = [
  { value: 'campi', label: '—' },
  { value: 'filtri', label: 'Filtri' },
  { value: 'righe', label: 'Righe' },
  { value: 'colonne', label: 'Colonne' },
]

const LAYOUT_INIZIALE = { righe: ['centro_lavoro', 'desc_comp'], colonna: 'tipo', filtri: {} }
const MAX_RIGHE = 3
const MAX_COLONNE = 15
const SEP = '\u0001'
const MAX_VISIBILI = 150

const nomeCampo = campo => CAMPI.find(item => item.value === campo)?.label || campo

const formatKg = valore => {
  if (valore === null || valore === undefined) return '-'
  return Number(valore).toLocaleString('it-IT', { maximumFractionDigits: 1 })
}

const formatCella = valore => (valore ? Number(valore).toLocaleString('it-IT', { maximumFractionDigits: 0 }) : '')

const formatPct = valore => {
  if (valore === null || valore === undefined) return '-'
  return `${Number(valore).toLocaleString('it-IT', { maximumFractionDigits: 2 })}%`
}

const formatData = valore => {
  if (!valore) return '-'
  const data = new Date(valore)
  if (Number.isNaN(data.getTime())) return String(valore)
  return data.toLocaleString('it-IT', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

function normalizzaLayout(salvato) {
  const valido = campo => CAMPI.some(item => item.value === campo)
  if (!salvato || typeof salvato !== 'object') return { ...LAYOUT_INIZIALE, filtri: {} }
  const righe = (Array.isArray(salvato.righe) ? salvato.righe : []).filter(valido).slice(0, MAX_RIGHE)
  const colonna = valido(salvato.colonna) && !righe.includes(salvato.colonna) ? salvato.colonna : ''
  const filtri = {}
  Object.entries(salvato.filtri || {}).forEach(([campo, voci]) => {
    if (valido(campo) && !righe.includes(campo) && campo !== colonna) filtri[campo] = Array.isArray(voci) ? voci : []
  })
  return { righe, colonna, filtri }
}

function zonaDi(layout, campo) {
  if (layout.righe.includes(campo)) return 'righe'
  if (layout.colonna === campo) return 'colonne'
  if (Object.prototype.hasOwnProperty.call(layout.filtri, campo)) return 'filtri'
  return 'campi'
}

function sposta(layout, campo, zona, prima = null) {
  const righe = layout.righe.filter(c => c !== campo)
  let colonna = layout.colonna === campo ? '' : layout.colonna
  const filtri = { ...layout.filtri }
  const valoriFiltro = filtri[campo]
  delete filtri[campo]
  if (zona === 'righe') {
    if (righe.length >= MAX_RIGHE) return layout
    const indice = prima ? righe.indexOf(prima) : -1
    if (indice >= 0) righe.splice(indice, 0, campo)
    else righe.push(campo)
  } else if (zona === 'colonne') {
    colonna = campo
  } else if (zona === 'filtri') {
    filtri[campo] = Array.isArray(valoriFiltro) ? valoriFiltro : []
  }
  return { righe, colonna, filtri }
}

function costruisciAlbero(dati, livelli) {
  const nuovo = (label, percorso) => ({ label, percorso, figli: new Map(), tot: 0, col: new Map() })
  const radice = nuovo('Totale', [])
  const aggiungi = (nodo, voce) => {
    nodo.tot += voce.kg
    if (voce.c !== null && voce.c !== undefined) nodo.col.set(voce.c, (nodo.col.get(voce.c) || 0) + voce.kg)
  }
  dati.forEach(voce => {
    let nodo = radice
    aggiungi(nodo, voce)
    for (let i = 0; i < livelli; i += 1) {
      const chiave = voce.k[i]
      if (!nodo.figli.has(chiave)) nodo.figli.set(chiave, nuovo(chiave, [...nodo.percorso, chiave]))
      nodo = nodo.figli.get(chiave)
      aggiungi(nodo, voce)
    }
  })
  return radice
}

const figliOrdinati = nodo => [...nodo.figli.values()].sort((a, b) => b.tot - a.tot)

function MultiSelect({ options, value, onChange, placeholder }) {
  const [aperto, setAperto] = useState(false)
  const [ricerca, setRicerca] = useState('')
  const contenitore = useRef(null)

  useEffect(() => {
    if (!aperto) return undefined
    const chiudiFuori = evento => {
      if (contenitore.current && !contenitore.current.contains(evento.target)) setAperto(false)
    }
    const chiudiConEsc = evento => {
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
    return termine ? options.filter(opzione => opzione.toLowerCase().includes(termine)) : options
  }, [options, ricerca])
  const visibili = risultati.slice(0, MAX_VISIBILI)
  const alterna = opzione => onChange(selezionati.has(opzione) ? value.filter(v => v !== opzione) : [...value, opzione])
  const riepilogo = value.length === 0 ? `${placeholder}: (Tutto)` : value.length === 1 ? `${placeholder}: ${value[0]}` : `${placeholder}: ${value.length} selezionati`

  return (
    <div ref={contenitore} className="relative w-56 max-w-full">
      <div className="flex w-full items-center rounded-lg border bg-white">
        <button
          type="button"
          onClick={() => setAperto(prec => !prec)}
          aria-expanded={aperto}
          title={value.join(', ')}
          className={`min-w-0 flex-1 truncate px-3 py-1.5 text-left text-sm ${value.length === 0 ? 'text-gray-500' : 'font-medium text-gray-800'}`}
        >
          {riepilogo}
        </button>
        {value.length > 0 && (
          <button type="button" onClick={() => onChange([])} aria-label={`Azzera filtro ${placeholder}`} className="px-2 text-sm text-gray-400 hover:text-gray-700">×</button>
        )}
        <ChevronDown size={14} className="mr-2 text-gray-400" />
      </div>
      {aperto && (
        <div className="absolute left-0 z-30 mt-1 w-72 max-w-[90vw] rounded-lg border bg-white shadow-lg">
          <div className="space-y-2 border-b p-2">
            <input autoFocus value={ricerca} onChange={e => setRicerca(e.target.value)} placeholder="Cerca..." aria-label={`Cerca ${placeholder}`} className="w-full rounded-lg border px-3 py-1.5 text-sm" />
            <div className="flex gap-2 text-xs">
              <button type="button" onClick={() => onChange(Array.from(new Set([...value, ...risultati])))} className="rounded border px-2 py-1 text-gray-600 hover:border-primary hover:text-primary">Seleziona tutti</button>
              <button type="button" onClick={() => onChange([])} className="rounded border px-2 py-1 text-gray-600 hover:border-primary hover:text-primary">Deseleziona</button>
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
            {risultati.length > MAX_VISIBILI && <li className="px-3 py-2 text-xs text-gray-400">Mostrati {MAX_VISIBILI} di {risultati.length}: affina la ricerca</li>}
          </ul>
        </div>
      )}
    </div>
  )
}

function Chip({ campo, zona, trascinato, setTrascinato, onDrop, onRimuovi, disabled }) {
  return (
    <span
      draggable={!disabled}
      onDragStart={evento => {
        evento.dataTransfer.effectAllowed = 'move'
        evento.dataTransfer.setData('text/plain', campo)
        setTrascinato(campo)
      }}
      onDragEnd={() => setTrascinato(null)}
      onDragOver={evento => { if (trascinato) evento.preventDefault() }}
      onDrop={evento => {
        evento.preventDefault()
        evento.stopPropagation()
        onDrop(zona, campo)
      }}
      className={`m-0.5 inline-flex items-center gap-1 rounded-md bg-primary px-2 py-1 text-xs font-medium text-white ${disabled ? '' : 'cursor-grab active:cursor-grabbing'} ${trascinato === campo ? 'opacity-40' : ''}`}
    >
      {!disabled && <GripVertical size={12} className="opacity-70" />}
      {nomeCampo(campo)}
      {!disabled && onRimuovi && (
        <button type="button" onClick={() => onRimuovi(campo)} aria-label={`Togli ${nomeCampo(campo)}`} className="ml-0.5 rounded hover:bg-white/20">
          <X size={12} />
        </button>
      )}
    </span>
  )
}

function Zona({ titolo, zona, trascinato, onDrop, children, nota }) {
  const [sopra, setSopra] = useState(false)
  return (
    <div
      onDragOver={evento => { if (trascinato) { evento.preventDefault(); setSopra(true) } }}
      onDragLeave={() => setSopra(false)}
      onDrop={evento => {
        evento.preventDefault()
        setSopra(false)
        onDrop(zona, null)
      }}
      className={`min-h-[3.25rem] rounded-lg border border-dashed bg-white p-1.5 transition-colors ${sopra ? 'border-primary bg-amber-50' : 'border-gray-300'}`}
    >
      <div className="px-1 text-[10px] font-bold uppercase tracking-wide text-gray-500">{titolo}</div>
      <div className="flex flex-wrap">{children}</div>
      {nota && <div className="px-1 text-[10px] text-gray-400">{nota}</div>}
    </div>
  )
}

export default function WasteReworkPareto({ items = [], config, onApply, onConfigChange, locked = false, periodo = null }) {
  const { isAdmin } = useAuth()
  const [layout, setLayout] = useState(() => normalizzaLayout(config?.pivot))
  const [info, setInfo] = useState(null)
  const [valori, setValori] = useState({})
  const [dati, setDati] = useState(null)
  const [caricamento, setCaricamento] = useState(false)
  const [errore, setErrore] = useState('')
  const [sincronizzando, setSincronizzando] = useState(false)
  const [versione, setVersione] = useState(0)
  const [aperti, setAperti] = useState(() => new Set())
  const [focus, setFocus] = useState([])
  const [top, setTop] = useState(15)
  const [trascinato, setTrascinato] = useState(null)
  const richiesta = useRef(0)
  const inputFile = useRef(null)
  const primoRender = useRef(true)

  const meseDa = periodo ? (periodo.dal || '').slice(0, 7) : ''
  const meseA = periodo ? (periodo.al || '').slice(0, 7) : ''
  const chiaveLayout = JSON.stringify(layout)

  const caricaInfo = async () => {
    try {
      const res = await api.get('/waste-rework/info')
      setInfo(res.data)
    } catch (err) {
      setInfo({ sincronizzato: false })
      setErrore(err.response?.data?.detail || 'Impossibile leggere i dati Waste & Rework')
    }
  }

  useEffect(() => { caricaInfo() }, [])

  useEffect(() => {
    Object.keys(layout.filtri).forEach(campo => {
      if (valori[campo]) return
      api.get('/waste-rework/valori', { params: { campo } })
        .then(res => setValori(prec => ({ ...prec, [campo]: res.data || [] })))
        .catch(() => setValori(prec => ({ ...prec, [campo]: [] })))
    })
  }, [chiaveLayout, versione])

  useEffect(() => {
    if (!info?.sincronizzato) return undefined
    const numero = ++richiesta.current
    const timer = setTimeout(async () => {
      setCaricamento(true)
      try {
        const filtriAttivi = {}
        Object.entries(layout.filtri).forEach(([campo, voci]) => { if (voci.length) filtriAttivi[campo] = voci })
        const params = { righe: layout.righe.join(','), colonna: layout.colonna || '' }
        if (Object.keys(filtriAttivi).length) params.filtri = JSON.stringify(filtriAttivi)
        if (meseDa) params.mese_da = meseDa
        if (meseA) params.mese_a = meseA
        const res = await api.get('/waste-rework/pivot', { params })
        if (numero === richiesta.current) {
          setDati(res.data)
          setErrore('')
        }
      } catch (err) {
        if (numero === richiesta.current) setErrore(err.response?.data?.detail || 'Errore nel calcolo della pivot')
      } finally {
        if (numero === richiesta.current) setCaricamento(false)
      }
    }, 300)
    return () => clearTimeout(timer)
  }, [chiaveLayout, info?.sincronizzato, versione, meseDa, meseA])

  useEffect(() => {
    setAperti(new Set())
    setFocus([])
  }, [layout.righe.join(',')])

  useEffect(() => {
    if (primoRender.current) {
      primoRender.current = false
      return
    }
    if (onApply || !onConfigChange) return
    onConfigChange({ ...(config || {}), pivot: layout, unita: 'kg' })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chiaveLayout])

  const albero = useMemo(() => (dati ? costruisciAlbero(dati.dati || [], (dati.righe || []).length) : null), [dati])

  const colonne = useMemo(() => {
    if (!albero || !dati?.colonna) return { voci: [], altro: false }
    const ordinate = [...albero.col.entries()].sort((a, b) => (dati.colonna === 'mese' || dati.colonna === 'settimana' ? String(a[0]).localeCompare(String(b[0])) : b[1] - a[1]))
    return { voci: ordinate.slice(0, MAX_COLONNE).map(([label]) => label), altro: ordinate.length > MAX_COLONNE }
  }, [albero, dati])

  const paretoDi = nodo => {
    if (!nodo) return []
    const figli = figliOrdinati(nodo)
    const elementi = figli.slice(0, top).map(item => ({ id: item.label, label: item.label, value: Math.round(item.tot * 10) / 10 }))
    if (figli.length > top) {
      const resto = figli.slice(top)
      elementi.push({ id: '__altri', label: `Altri (${resto.length})`, value: Math.round(resto.reduce((somma, item) => somma + item.tot, 0) * 10) / 10, color: '#A5A5A5' })
    }
    return elementi
  }

  const livelliPareto = useMemo(() => {
    if (!albero || !dati?.righe?.length) return []
    const livelli = []
    let nodo = albero
    for (let i = 0; i < dati.righe.length; i += 1) {
      livelli.push({ indice: i, campo: dati.righe[i], nodo, percorso: focus.slice(0, i) })
      const scelta = focus[i]
      if (!scelta || !nodo.figli.has(scelta)) break
      nodo = nodo.figli.get(scelta)
    }
    return livelli
  }, [albero, dati, focus])

  const pareto = livelliPareto.length ? paretoDi(livelliPareto[livelliPareto.length - 1].nodo) : []

  const scegli = (indice, label) => setFocus(prec => (prec[indice] === label ? prec.slice(0, indice) : [...prec.slice(0, indice), label]))

  const rilascia = (zona, prima) => {
    const campo = trascinato
    setTrascinato(null)
    if (!campo || locked) return
    if (zona === 'righe' && !layout.righe.includes(campo) && layout.righe.length >= MAX_RIGHE) {
      setErrore(`Massimo ${MAX_RIGHE} campi in Righe`)
      return
    }
    setErrore('')
    setLayout(prec => sposta(prec, campo, zona, prima))
  }

  const cambiaZona = (campo, zona) => {
    if (zona === 'righe' && !layout.righe.includes(campo) && layout.righe.length >= MAX_RIGHE) {
      setErrore(`Massimo ${MAX_RIGHE} campi in Righe`)
      return
    }
    setErrore('')
    setLayout(prec => sposta(prec, campo, zona))
  }

  const impostaFiltro = (campo, voci) => setLayout(prec => ({ ...prec, filtri: { ...prec.filtri, [campo]: voci } }))

  const alternaRiga = chiave => setAperti(prec => {
    const next = new Set(prec)
    if (next.has(chiave)) next.delete(chiave)
    else next.add(chiave)
    return next
  })

  const espandiTutto = () => {
    if (!albero) return
    const tutti = new Set()
    const visita = nodo => {
      if (nodo.figli.size && nodo.percorso.length) tutti.add(nodo.percorso.join(SEP))
      nodo.figli.forEach(visita)
    }
    visita(albero)
    setAperti(tutti)
  }

  const sincronizza = async evento => {
    const file = evento.target.files?.[0]
    evento.target.value = ''
    if (!file) return
    if (!confirm(`Sostituire i dati Waste & Rework attuali con il file "${file.name}"?`)) return
    setSincronizzando(true)
    setErrore('')
    try {
      const formData = new FormData()
      formData.append('file', file)
      await api.post('/waste-rework/sync', formData, { headers: { 'Content-Type': 'multipart/form-data' }, timeout: 300000 })
      await caricaInfo()
      setValori({})
      setVersione(n => n + 1)
    } catch (err) {
      setErrore(err.response?.data?.detail || 'La sincronizzazione non ha risposto in tempo: potrebbe essere ancora in corso. Attendi un minuto e ricarica la pagina.')
    } finally {
      setSincronizzando(false)
    }
  }

  const applica = () => {
    if (!pareto.length) return
    if (items.length > 0 && !confirm(`Il Loss Deployment contiene già ${items.length} categorie. Sostituirle con quelle di questo Pareto?`)) return
    const adesso = Date.now()
    onApply(pareto.map((elemento, indice) => ({ id: `wr_${adesso}_${indice}`, label: elemento.label, value: elemento.value, fonte: 'waste_rework' })))
    onConfigChange?.({
      pivot: layout,
      focus,
      unita: 'kg',
      totale_kg: dati?.totale_kg,
      totale_prodotto_kg: dati?.totale_prodotto_kg,
      pct_su_prodotto: dati?.pct_su_prodotto,
      estratto_il: new Date().toISOString(),
      file: info?.file || '',
    })
  }

  const righeTabella = []
  if (albero) {
    const visita = (nodo, livello) => {
      figliOrdinati(nodo).forEach(figlio => {
        const chiave = figlio.percorso.join(SEP)
        const apribile = figlio.figli.size > 0 && livello < (dati.righe.length - 1)
        righeTabella.push({ nodo: figlio, livello, chiave, apribile, aperto: aperti.has(chiave) })
        if (apribile && aperti.has(chiave)) visita(figlio, livello + 1)
      })
    }
    visita(albero, 0)
  }

  const valoreColonne = nodo => {
    const celle = colonne.voci.map(label => nodo.col.get(label) || 0)
    const altro = colonne.altro ? Math.max(nodo.tot - celle.reduce((s, v) => s + v, 0), 0) : 0
    return { celle, altro }
  }

  const campiLiberi = CAMPI.filter(item => zonaDi(layout, item.value) === 'campi').map(item => item.value)

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-gray-50 px-3 py-2">
        <div className="min-w-0 text-xs text-gray-600">
          <div className="font-semibold text-gray-700">Fonte dati: Waste &amp; Rework</div>
          <div className="truncate">
            {info?.sincronizzato ? `${info.file} - aggiornato il ${formatData(info.sincronizzato_il)} - dati dal ${info.mese_da || '?'} al ${info.mese_a || '?'}` : 'Nessun file caricato'}
          </div>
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

      {sincronizzando && <div className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs text-blue-800">Lettura del file in corso. Può richiedere circa un minuto: non chiudere la pagina.</div>}
      {errore && <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">{errore}</div>}

      {!info?.sincronizzato ? (
        <div className="rounded-lg bg-gray-50 p-8 text-center text-sm text-gray-500">
          {isAdmin ? 'Carica il file Waste & Rework per generare la pivot.' : 'I dati Waste & Rework non sono ancora stati caricati. Chiedi a un amministratore di sincronizzare il file.'}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_17rem]">
            <div className="order-2 min-w-0 space-y-3 xl:order-1">
              {Object.keys(layout.filtri).length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {Object.keys(layout.filtri).map(campo => (
                    <MultiSelect
                      key={campo}
                      options={valori[campo] || []}
                      value={layout.filtri[campo] || []}
                      onChange={voci => impostaFiltro(campo, voci)}
                      placeholder={nomeCampo(campo)}
                    />
                  ))}
                </div>
              )}

              {dati && (
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <div className="rounded-lg bg-gray-50 p-2 text-center">
                    <div className="text-[11px] uppercase text-gray-500">Scarto / rework</div>
                    <div className="font-bold text-primary">{formatKg(dati.totale_kg)} kg</div>
                  </div>
                  <div className="rounded-lg bg-gray-50 p-2 text-center">
                    <div className="text-[11px] uppercase text-gray-500">Produzione</div>
                    <div className="font-bold text-gray-700">{formatKg(dati.totale_prodotto_kg)} kg</div>
                  </div>
                  <div className="rounded-lg bg-gray-50 p-2 text-center">
                    <div className="text-[11px] uppercase text-gray-500">% su produzione</div>
                    <div className="font-bold text-gray-700">{formatPct(dati.pct_su_prodotto)}</div>
                  </div>
                </div>
              )}

              {dati && dati.righe.length > 1 && (
                <div className="flex gap-2 text-xs">
                  <button type="button" onClick={espandiTutto} className="rounded border bg-white px-2 py-1 text-gray-600 hover:border-primary hover:text-primary">Espandi tutto</button>
                  <button type="button" onClick={() => setAperti(new Set())} className="rounded border bg-white px-2 py-1 text-gray-600 hover:border-primary hover:text-primary">Comprimi tutto</button>
                </div>
              )}

              <div className={`max-h-[32rem] overflow-auto rounded-lg border ${caricamento ? 'opacity-60' : ''}`}>
                {!dati ? (
                  <div className="p-8 text-center text-sm text-gray-400">Calcolo in corso...</div>
                ) : dati.dati.length === 0 ? (
                  <div className="p-8 text-center text-sm text-gray-400">Nessun dato con questi filtri.</div>
                ) : (
                  <table className="w-full border-collapse text-sm">
                    <thead className="sticky top-0 z-20 bg-gray-100 text-xs text-gray-600">
                      <tr>
                        <th className="sticky left-0 z-30 min-w-[14rem] border-b border-r bg-gray-100 px-3 py-2 text-left font-semibold">
                          {dati.righe.length ? dati.righe.map(nomeCampo).join(' / ') : 'Totale'}
                        </th>
                        {colonne.voci.map(label => (
                          <th key={label} className="min-w-[6rem] max-w-[10rem] border-b px-2 py-2 text-right align-bottom font-semibold">
                            <span className="block break-words">{label}</span>
                          </th>
                        ))}
                        {colonne.altro && <th className="min-w-[5rem] border-b px-2 py-2 text-right align-bottom font-semibold text-gray-500">Altro</th>}
                        <th className="min-w-[6.5rem] border-b border-l bg-gray-100 px-3 py-2 text-right align-bottom font-bold">Totale</th>
                      </tr>
                    </thead>
                    <tbody>
                      {righeTabella.map(({ nodo, livello, chiave, apribile, aperto }) => {
                        const { celle, altro } = valoreColonne(nodo)
                        const fondo = livello === 0 ? 'bg-white font-semibold' : 'bg-white'
                        return (
                          <tr key={chiave} className="border-t hover:bg-amber-50/40">
                            <td className={`sticky left-0 z-10 border-r px-3 py-1.5 ${fondo}`} style={{ paddingLeft: `${0.75 + livello * 1.25}rem` }}>
                              <span className="flex items-start gap-1">
                                {apribile ? (
                                  <button type="button" onClick={() => alternaRiga(chiave)} aria-expanded={aperto} aria-label={aperto ? `Chiudi ${nodo.label}` : `Apri ${nodo.label}`} className="mt-0.5 rounded text-gray-500 hover:text-primary">
                                    {aperto ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                                  </button>
                                ) : <span className="w-[14px] shrink-0" />}
                                <span className="break-words">{nodo.label}</span>
                              </span>
                            </td>
                            {celle.map((valore, indice) => <td key={colonne.voci[indice]} className="px-2 py-1.5 text-right tabular-nums">{formatCella(valore)}</td>)}
                            {colonne.altro && <td className="px-2 py-1.5 text-right tabular-nums text-gray-500">{formatCella(altro)}</td>}
                            <td className="border-l bg-gray-50 px-3 py-1.5 text-right font-semibold tabular-nums">{formatCella(nodo.tot)}</td>
                          </tr>
                        )
                      })}
                    </tbody>
                    <tfoot className="sticky bottom-0 z-20">
                      {albero && (() => {
                        const { celle, altro } = valoreColonne(albero)
                        return (
                          <tr className="border-t-2 bg-gray-100 font-bold">
                            <td className="sticky left-0 z-30 border-r bg-gray-100 px-3 py-2">Totale complessivo</td>
                            {celle.map((valore, indice) => <td key={colonne.voci[indice]} className="px-2 py-2 text-right tabular-nums">{formatCella(valore)}</td>)}
                            {colonne.altro && <td className="px-2 py-2 text-right tabular-nums">{formatCella(altro)}</td>}
                            <td className="border-l px-3 py-2 text-right tabular-nums">{formatCella(albero.tot)}</td>
                          </tr>
                        )
                      })()}
                    </tfoot>
                  </table>
                )}
              </div>
            </div>

            <aside className="order-1 rounded-lg border bg-gray-50 p-3 text-sm xl:order-2">
              <div className="mb-2 text-xs font-bold uppercase text-gray-600">Campi tabella pivot</div>
              <ul className="mb-3 divide-y rounded-lg border bg-white">
                {CAMPI.map(item => {
                  const zona = zonaDi(layout, item.value)
                  return (
                    <li
                      key={item.value}
                      draggable={!locked}
                      onDragStart={evento => {
                        evento.dataTransfer.effectAllowed = 'move'
                        evento.dataTransfer.setData('text/plain', item.value)
                        setTrascinato(item.value)
                      }}
                      onDragEnd={() => setTrascinato(null)}
                      className={`flex items-center justify-between gap-2 px-2 py-1.5 ${locked ? '' : 'cursor-grab'} ${trascinato === item.value ? 'opacity-40' : ''}`}
                    >
                      <span className="flex min-w-0 items-center gap-1">
                        <GripVertical size={13} className="shrink-0 text-gray-400" />
                        <span className={`truncate ${zona === 'campi' ? 'text-gray-700' : 'font-semibold text-primary'}`}>{item.label}</span>
                      </span>
                      <select
                        value={zona}
                        disabled={locked}
                        onChange={evento => cambiaZona(item.value, evento.target.value)}
                        aria-label={`Posizione di ${item.label}`}
                        className="rounded border px-1 py-0.5 text-xs"
                      >
                        {ZONE.map(z => <option key={z.value} value={z.value}>{z.label}</option>)}
                      </select>
                    </li>
                  )
                })}
              </ul>
              <div className="grid grid-cols-2 gap-1.5">
                <Zona titolo="Filtri" zona="filtri" trascinato={trascinato} onDrop={rilascia}>
                  {Object.keys(layout.filtri).map(campo => <Chip key={campo} campo={campo} zona="filtri" trascinato={trascinato} setTrascinato={setTrascinato} onDrop={rilascia} onRimuovi={c => cambiaZona(c, 'campi')} disabled={locked} />)}
                </Zona>
                <Zona titolo="Colonne" zona="colonne" trascinato={trascinato} onDrop={rilascia}>
                  {layout.colonna && <Chip campo={layout.colonna} zona="colonne" trascinato={trascinato} setTrascinato={setTrascinato} onDrop={rilascia} onRimuovi={c => cambiaZona(c, 'campi')} disabled={locked} />}
                </Zona>
                <Zona titolo="Righe" zona="righe" trascinato={trascinato} onDrop={rilascia} nota={`max ${MAX_RIGHE}`}>
                  {layout.righe.map(campo => <Chip key={campo} campo={campo} zona="righe" trascinato={trascinato} setTrascinato={setTrascinato} onDrop={rilascia} onRimuovi={c => cambiaZona(c, 'campi')} disabled={locked} />)}
                </Zona>
                <Zona titolo="Valori" zona="campi" trascinato={null} onDrop={() => {}}>
                  <span className="m-0.5 inline-flex rounded-md bg-gray-200 px-2 py-1 text-xs font-medium text-gray-700">Somma kg</span>
                </Zona>
              </div>
              {campiLiberi.length > 0 && (
                <div
                  onDragOver={evento => { if (trascinato) evento.preventDefault() }}
                  onDrop={evento => { evento.preventDefault(); rilascia('campi', null) }}
                  className="mt-1.5 rounded-lg border border-dashed border-gray-300 p-1.5 text-[10px] text-gray-400"
                >
                  Trascina qui per togliere un campo
                </div>
              )}
              <p className="mt-2 text-[11px] text-gray-500">Trascina i campi nelle aree, come in Excel. In Righe puoi rilasciare un campo sopra un altro per cambiarne l'ordine.</p>
            </aside>
          </div>

          {livelliPareto.length > 0 && (
            <div className="space-y-6">
              <div className="flex items-center justify-end">
                <label className="flex items-center gap-2 text-xs text-gray-600">
                  Voci nei grafici
                  <select value={top} onChange={evento => setTop(parseInt(evento.target.value, 10))} className="rounded border px-2 py-1 text-xs">
                    {[10, 15, 20, 30].map(n => <option key={n} value={n}>{n}</option>)}
                  </select>
                </label>
              </div>
              {livelliPareto.map(livello => {
                const elementi = paretoDi(livello.nodo)
                const ultimo = livello.indice >= dati.righe.length - 1
                const prossimo = dati.righe[livello.indice + 1]
                return (
                  <div key={`${livello.indice}-${livello.percorso.join(SEP)}`} className="space-y-2">
                    <ParetoChart
                      losses={elementi}
                      title={`Pareto per ${nomeCampo(livello.campo)}`}
                      subtitle={livello.percorso.length ? `${livello.percorso.join(' › ')} - kg` : 'kg'}
                      targetPercent={80}
                      unit="kg"
                    />
                    {!ultimo && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="mr-1 text-xs text-gray-500">Dettaglio {nomeCampo(prossimo)} per:</span>
                        {elementi.filter(item => item.id !== '__altri').map(item => {
                          const attivo = focus[livello.indice] === item.label
                          return (
                            <button
                              key={item.label}
                              type="button"
                              aria-pressed={attivo}
                              onClick={() => scegli(livello.indice, item.label)}
                              className={`rounded-lg border px-2.5 py-1 text-xs font-medium ${attivo ? 'border-primary bg-primary text-white' : 'bg-white text-gray-700 hover:border-primary hover:text-primary'}`}
                            >
                              {item.label}
                            </button>
                          )
                        })}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}

          {onApply && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-yellow-200 bg-yellow-50 px-3 py-2">
              <p className="text-xs text-yellow-800">
                {config?.estratto_il ? `Ultimo Pareto salvato nel Loss Deployment: ${formatData(config.estratto_il)}, ${formatKg(config.totale_kg)} kg.` : 'Il Pareto mostrato qui non è ancora salvato nel Loss Deployment.'}
                {' '}Per fissare la baseline usa il pulsante e poi Salva il Kaizen.
              </p>
              <button type="button" onClick={applica} disabled={!pareto.length || caricamento} className="rounded-lg bg-primary px-3 py-2 text-sm font-medium text-white hover:bg-primary-light disabled:opacity-50">
                Usa nel Loss Deployment
              </button>
            </div>
          )}
        </>
      )}
    </div>
  )
}
