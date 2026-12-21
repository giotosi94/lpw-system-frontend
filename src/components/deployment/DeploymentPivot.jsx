import { useEffect, useMemo, useRef, useState } from 'react'
import { ChevronDown, GripVertical, X } from 'lucide-react'
import ParetoChart from '../pillar/ParetoChart'
import {
  SEP, costruisciAlbero, elementiPareto, formatKg, formatPct, livelliPareto, sposta, zonaDi,
} from './deploymentPivotUtils'

const MAX_VISIBILI = 150

const ZONE = [
  { value: 'campi', label: '—' },
  { value: 'filtri', label: 'Filtri' },
  { value: 'righe', label: 'Righe' },
]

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

function Chip({ campo, etichetta, zona, trascinato, setTrascinato, onDrop, onRimuovi, disabled }) {
  return (
    <span
      draggable={!disabled}
      data-chip={campo}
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
      {etichetta}
      {!disabled && onRimuovi && (
        <button type="button" onClick={() => onRimuovi(campo)} aria-label={`Togli ${etichetta}`} className="ml-0.5 rounded hover:bg-white/20">
          <X size={12} />
        </button>
      )}
    </span>
  )
}

function Zona({ titolo, zona, trascinato, onDrop, children, nota, className = '' }) {
  const [sopra, setSopra] = useState(false)
  return (
    <div
      data-zona={zona}
      onDragOver={evento => { if (trascinato) { evento.preventDefault(); setSopra(true) } }}
      onDragLeave={() => setSopra(false)}
      onDrop={evento => {
        evento.preventDefault()
        setSopra(false)
        onDrop(zona, null)
      }}
      className={`min-h-[3.25rem] rounded-lg border border-dashed bg-white p-1.5 transition-colors ${sopra ? 'border-primary bg-amber-50' : 'border-gray-300'} ${className}`}
    >
      <div className="px-1 text-[10px] font-bold uppercase tracking-wide text-gray-500">{titolo}</div>
      <div className="flex flex-wrap">{children}</div>
      {nota && <div className="px-1 text-[10px] text-gray-400">{nota}</div>}
    </div>
  )
}

export default function DeploymentPivot({
  campi,
  layout,
  onLayoutChange,
  caricaDati,
  caricaValori,
  chiaveDati = '',
  versione = 0,
  locked = false,
  maxRighe = 3,
  unita = 'kg',
  titoloGrafico = 'Pareto Scarto e Rework',
  renderFooter = null,
}) {
  const [dati, setDati] = useState(null)
  const [caricamento, setCaricamento] = useState(false)
  const [errore, setErrore] = useState('')
  const [valori, setValori] = useState({})
  const [focus, setFocus] = useState([])
  const [top, setTop] = useState(15)
  const [trascinato, setTrascinato] = useState(null)
  const richiesta = useRef(0)
  const caricaDatiRef = useRef(caricaDati)
  const caricaValoriRef = useRef(caricaValori)
  caricaDatiRef.current = caricaDati
  caricaValoriRef.current = caricaValori

  const nomeCampo = campo => campi.find(item => item.value === campo)?.label || campo
  const chiaveLayout = JSON.stringify(layout)
  const chiaveRighe = layout.righe.join(',')

  useEffect(() => {
    Object.keys(layout.filtri).forEach(campo => {
      const chiave = `${versione}|${campo}`
      if (valori[chiave]) return
      Promise.resolve(caricaValoriRef.current(campo))
        .then(voci => setValori(prec => ({ ...prec, [chiave]: voci || [] })))
        .catch(() => setValori(prec => ({ ...prec, [chiave]: [] })))
    })
  }, [chiaveLayout, versione])

  useEffect(() => {
    const numero = ++richiesta.current
    const timer = setTimeout(async () => {
      setCaricamento(true)
      try {
        const risultato = await caricaDatiRef.current(layout)
        if (numero === richiesta.current) {
          setDati(risultato)
          setErrore('')
        }
      } catch (err) {
        if (numero === richiesta.current) setErrore(err?.response?.data?.detail || err?.message || 'Errore nel calcolo')
      } finally {
        if (numero === richiesta.current) setCaricamento(false)
      }
    }, 300)
    return () => clearTimeout(timer)
  }, [chiaveLayout, chiaveDati, versione])

  useEffect(() => { setFocus([]) }, [chiaveRighe])

  const albero = useMemo(() => (dati ? costruisciAlbero(dati.dati || [], (dati.righe || []).length) : null), [dati])
  const livelli = useMemo(() => livelliPareto(albero, dati?.righe || [], focus), [albero, dati, focus])
  const elementiUltimo = livelli.length ? elementiPareto(livelli[livelli.length - 1].nodo, top) : []

  const rilascia = (zona, prima) => {
    const campo = trascinato
    setTrascinato(null)
    if (!campo || locked) return
    if (zona === 'righe' && !layout.righe.includes(campo) && layout.righe.length >= maxRighe) {
      setErrore(`Massimo ${maxRighe} campi in Righe`)
      return
    }
    setErrore('')
    onLayoutChange(sposta(layout, campo, zona, maxRighe, prima))
  }

  const cambiaZona = (campo, zona) => {
    if (zona === 'righe' && !layout.righe.includes(campo) && layout.righe.length >= maxRighe) {
      setErrore(`Massimo ${maxRighe} campi in Righe`)
      return
    }
    setErrore('')
    onLayoutChange(sposta(layout, campo, zona, maxRighe))
  }

  const impostaFiltro = (campo, voci) => onLayoutChange({ ...layout, filtri: { ...layout.filtri, [campo]: voci } })

  const cliccaColonna = (indice, ultimo, voce) => {
    if (ultimo || !voce || voce.id === '__altri') return
    setFocus(prec => (prec[indice] === voce.label ? prec.slice(0, indice) : [...prec.slice(0, indice), voce.label]))
  }

  const haProduzione = dati && dati.totale_prodotto_kg !== null && dati.totale_prodotto_kg !== undefined

  return (
    <div className="space-y-4">
      {errore && <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">{errore}</div>}

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_17rem]">
        <div className="order-2 min-w-0 space-y-4 xl:order-1">
          {Object.keys(layout.filtri).length > 0 && (
            <div className="flex flex-wrap gap-2">
              {Object.keys(layout.filtri).map(campo => (
                <MultiSelect
                  key={campo}
                  options={valori[`${versione}|${campo}`] || []}
                  value={layout.filtri[campo] || []}
                  onChange={voci => impostaFiltro(campo, voci)}
                  placeholder={nomeCampo(campo)}
                />
              ))}
            </div>
          )}

          {dati && (
            <div className={`grid grid-cols-1 gap-2 ${haProduzione ? 'sm:grid-cols-3' : ''}`}>
              <div className="rounded-lg bg-gray-50 p-2 text-center">
                <div className="text-[11px] uppercase text-gray-500">Scarto / rework</div>
                <div className="font-bold text-primary">{formatKg(dati.totale_kg)} {unita}</div>
              </div>
              {haProduzione && (
                <>
                  <div className="rounded-lg bg-gray-50 p-2 text-center">
                    <div className="text-[11px] uppercase text-gray-500">Produzione</div>
                    <div className="font-bold text-gray-700">{formatKg(dati.totale_prodotto_kg)} {unita}</div>
                  </div>
                  <div className="rounded-lg bg-gray-50 p-2 text-center">
                    <div className="text-[11px] uppercase text-gray-500">% su produzione</div>
                    <div className="font-bold text-gray-700">{formatPct(dati.pct_su_prodotto)}</div>
                  </div>
                </>
              )}
            </div>
          )}

          <div className={`space-y-6 ${caricamento ? 'opacity-60 transition-opacity' : 'transition-opacity'}`}>
            {!dati && !errore && <div className="rounded-lg bg-gray-50 p-8 text-center text-sm text-gray-400">Calcolo in corso...</div>}
            {dati && livelli.length > 0 && (
              <div className="flex items-center justify-end">
                <label className="flex items-center gap-2 text-xs text-gray-600">
                  Voci nei grafici
                  <select value={top} onChange={evento => setTop(parseInt(evento.target.value, 10))} className="rounded border px-2 py-1 text-xs">
                    {[10, 15, 20, 30].map(n => <option key={n} value={n}>{n}</option>)}
                  </select>
                </label>
              </div>
            )}
            {dati && livelli.length === 0 && <div className="rounded-lg bg-gray-50 p-8 text-center text-sm text-gray-400">Nessun dato con questi filtri.</div>}
            {livelli.map(livello => {
              const ultimo = livello.indice >= dati.righe.length - 1
              const prossimo = dati.righe[livello.indice + 1]
              return (
                <div key={`${livello.indice}|${livello.percorso.join(SEP)}`} className="space-y-1" data-livello={livello.indice}>
                  <ParetoChart
                    losses={elementiPareto(livello.nodo, top)}
                    title={`${titoloGrafico} · ${nomeCampo(livello.campo)}`}
                    subtitle={livello.percorso.length ? `${livello.percorso.join(' › ')} - ${unita}` : unita}
                    unit={unita}
                    soloBarre
                    formatValue={formatKg}
                    selezionato={focus[livello.indice] || null}
                    onBarClick={ultimo ? null : voce => cliccaColonna(livello.indice, ultimo, voce)}
                  />
                  {!ultimo && <p className="text-center text-[11px] text-gray-400">Clicca una colonna per il dettaglio per {nomeCampo(prossimo)}</p>}
                </div>
              )
            })}
          </div>

          {renderFooter && renderFooter({ elementi: elementiUltimo, dati, caricamento, layout, focus, livello: livelli.length ? livelli[livelli.length - 1] : null, nomeCampo })}
        </div>

        <aside className="order-1 rounded-lg border bg-gray-50 p-3 text-sm xl:order-2">
          <div className="mb-2 text-xs font-bold uppercase text-gray-600">Campi tabella pivot</div>
          <ul className="mb-3 divide-y rounded-lg border bg-white">
            {campi.map(item => {
              const zona = zonaDi(layout, item.value)
              return (
                <li
                  key={item.value}
                  draggable={!locked}
                  data-campo={item.value}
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
              {Object.keys(layout.filtri).map(campo => (
                <Chip key={campo} campo={campo} etichetta={nomeCampo(campo)} zona="filtri" trascinato={trascinato} setTrascinato={setTrascinato} onDrop={rilascia} onRimuovi={c => cambiaZona(c, 'campi')} disabled={locked} />
              ))}
            </Zona>
            <Zona titolo="Righe" zona="righe" trascinato={trascinato} onDrop={rilascia} nota={`max ${maxRighe}`}>
              {layout.righe.map(campo => (
                <Chip key={campo} campo={campo} etichetta={nomeCampo(campo)} zona="righe" trascinato={trascinato} setTrascinato={setTrascinato} onDrop={rilascia} onRimuovi={layout.righe.length > 1 ? c => cambiaZona(c, 'campi') : null} disabled={locked} />
              ))}
            </Zona>
            <div className="col-span-2 rounded-lg border border-dashed border-gray-300 bg-white p-1.5">
              <div className="px-1 text-[10px] font-bold uppercase tracking-wide text-gray-500">Valori</div>
              <span className="m-0.5 inline-flex rounded-md bg-gray-200 px-2 py-1 text-xs font-medium text-gray-700">Somma {unita}</span>
            </div>
            <Zona titolo="Togli" zona="campi" trascinato={trascinato} onDrop={rilascia} className="col-span-2 min-h-[2rem]" />
          </div>
          <p className="mt-2 text-[11px] text-gray-500">Trascina i campi nelle aree. Ogni campo in Righe è un Pareto: clicca una colonna per scendere al livello successivo.</p>
        </aside>
      </div>
    </div>
  )
}
