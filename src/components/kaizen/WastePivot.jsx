import { useEffect, useMemo, useRef, useState } from 'react'
import api from '../../services/api'

const DIMENSIONI = [
  { value: 'centro_lavoro', label: 'Linea' },
  { value: 'desc_comp', label: 'Tipologia' },
  { value: 'chiave', label: 'Famiglia prodotto' },
  { value: 'prodotto', label: 'Prodotto' },
  { value: 'reparto', label: 'Reparto' },
  { value: 'tipo', label: 'Scarto / Rework' },
  { value: 'mese', label: 'Mese' },
]

const MAX_COLONNE = 8
const TOP_CELLE = 30
const ALTRO = 'Altro'

const isAltro = valore => /^altr/i.test(String(valore || '').trim())

const codiceTipo = valore => {
  if (/REW/i.test(valore)) return 'REW'
  if (/SCA/i.test(valore)) return 'SCA'
  return ''
}

function filtroPer(dimensione, valore) {
  if (dimensione === 'centro_lavoro') return { linea_sel: valore }
  if (dimensione === 'desc_comp') return { desc_comp_sel: valore, logica: 'and' }
  if (dimensione === 'chiave') return { chiave_sel: valore }
  if (dimensione === 'prodotto') return { prodotto_sel: valore, logica: 'and' }
  if (dimensione === 'reparto') return { reparto: valore }
  if (dimensione === 'tipo') return codiceTipo(valore) ? { tipo: codiceTipo(valore) } : null
  if (dimensione === 'mese') return { mese_da: valore, mese_a: valore }
  return null
}

const formatKg = valore => Number(valore || 0).toLocaleString('it-IT', { maximumFractionDigits: 0 })
const formatPct = valore => `${Number(valore || 0).toLocaleString('it-IT', { maximumFractionDigits: 1 })}%`

export default function WastePivot({ params, top = 15, versione = 0, onFiltra }) {
  const [righe, setRighe] = useState('centro_lavoro')
  const [colonne, setColonne] = useState('desc_comp')
  const [modo, setModo] = useState('kg')
  const [dati, setDati] = useState(null)
  const [caricamento, setCaricamento] = useState(false)
  const [errore, setErrore] = useState('')
  const richiesta = useRef(0)
  const chiaveParametri = JSON.stringify(params || {})

  useEffect(() => {
    if (righe === colonne) {
      setDati(null)
      return undefined
    }
    const numero = ++richiesta.current
    const timer = setTimeout(async () => {
      setCaricamento(true)
      try {
        const base = JSON.parse(chiaveParametri)
        const [colRes, rowRes] = await Promise.all([
          api.get('/waste-rework/pareto', { params: { ...base, raggruppa_per: colonne, top: MAX_COLONNE } }),
          api.get('/waste-rework/pareto', { params: { ...base, raggruppa_per: righe, top } }),
        ])
        const colonneDati = (colRes.data?.elementi || []).filter(item => !isAltro(item.label) && filtroPer(colonne, item.label))
        const righeDati = (rowRes.data?.elementi || []).filter(item => !isAltro(item.label))
        const celle = await Promise.all(colonneDati.map(colonna => api.get('/waste-rework/pareto', {
          params: { ...base, ...filtroPer(colonne, colonna.label), raggruppa_per: righe, top: TOP_CELLE },
        }).then(res => res.data?.elementi || [])))
        if (numero !== richiesta.current) return
        const mappa = new Map()
        colonneDati.forEach((colonna, indice) => {
          celle[indice].forEach(cella => mappa.set(`${cella.label}\u0000${colonna.label}`, Number(cella.value) || 0))
        })
        const tabella = righeDati.map(riga => {
          const valori = colonneDati.map(colonna => mappa.get(`${riga.label}\u0000${colonna.label}`) || 0)
          const totale = Number(riga.value) || 0
          const somma = valori.reduce((acc, valore) => acc + valore, 0)
          return { label: riga.label, valori, altro: Math.max(totale - somma, 0), totale }
        })
        const totaleColonne = colonneDati.reduce((acc, colonna) => acc + (Number(colonna.value) || 0), 0)
        const totaleGenerale = Number(colRes.data?.totale_kg) || 0
        setDati({
          colonne: colonneDati.map(colonna => ({ label: colonna.label, totale: Number(colonna.value) || 0 })),
          righe: tabella,
          altroColonne: tabella.some(riga => riga.altro >= 1) || totaleGenerale - totaleColonne >= 1,
          totaleAltro: Math.max(totaleGenerale - totaleColonne, 0),
          totale: totaleGenerale,
        })
        setErrore('')
      } catch (err) {
        if (numero === richiesta.current) setErrore(err.response?.data?.detail || 'Errore nel calcolo della pivot')
      } finally {
        if (numero === richiesta.current) setCaricamento(false)
      }
    }, 400)
    return () => clearTimeout(timer)
  }, [chiaveParametri, righe, colonne, top, versione])

  const massimo = useMemo(() => {
    if (!dati) return 0
    return dati.righe.reduce((max, riga) => Math.max(max, ...riga.valori), 0)
  }, [dati])

  const mostra = valore => {
    if (!valore) return '·'
    if (modo === 'pct') return dati?.totale > 0 ? formatPct(valore / dati.totale * 100) : '·'
    return formatKg(valore)
  }

  const sfondo = valore => {
    if (!valore || massimo <= 0) return {}
    const rapporto = valore / massimo
    return {
      backgroundColor: `rgba(120, 72, 40, ${(0.06 + rapporto * 0.55).toFixed(3)})`,
      color: rapporto > 0.65 ? '#ffffff' : undefined,
    }
  }

  const clicca = (rigaLabel, colonnaLabel) => {
    if (!onFiltra) return
    const coppie = [{ dim: righe, label: rigaLabel }]
    if (colonnaLabel) coppie.push({ dim: colonne, label: colonnaLabel })
    onFiltra(coppie)
  }

  const etichetta = valore => DIMENSIONI.find(item => item.value === valore)?.label || valore
  const selectClass = 'rounded-lg border bg-white px-2 py-1.5 text-sm'

  return (
    <section className="space-y-3 rounded-lg border bg-white p-3">
      <div className="flex flex-wrap items-end gap-3">
        <div>
          <label htmlFor="pivot-righe" className="block text-xs font-bold uppercase text-gray-600 mb-1">Righe</label>
          <select id="pivot-righe" value={righe} onChange={event => setRighe(event.target.value)} className={selectClass}>
            {DIMENSIONI.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="pivot-colonne" className="block text-xs font-bold uppercase text-gray-600 mb-1">Colonne</label>
          <select id="pivot-colonne" value={colonne} onChange={event => setColonne(event.target.value)} className={selectClass}>
            {DIMENSIONI.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}
          </select>
        </div>
        <button
          type="button"
          onClick={() => { setRighe(colonne); setColonne(righe) }}
          className="rounded-lg border bg-white px-3 py-1.5 text-sm text-gray-600 hover:border-primary hover:text-primary"
        >
          Inverti
        </button>
        <div className="ml-auto flex gap-1" role="group" aria-label="Valore">
          {[{ v: 'kg', l: 'kg' }, { v: 'pct', l: '% sul totale' }].map(opzione => (
            <button
              key={opzione.v}
              type="button"
              aria-pressed={modo === opzione.v}
              onClick={() => setModo(opzione.v)}
              className={`rounded-lg border px-3 py-1.5 text-xs font-medium ${modo === opzione.v ? 'border-primary bg-primary text-white' : 'bg-white text-gray-600'}`}
            >
              {opzione.l}
            </button>
          ))}
        </div>
      </div>
      {righe === colonne && <p className="text-sm text-amber-800">Scegli due dimensioni diverse per righe e colonne.</p>}
      {errore && <p role="alert" className="text-sm text-red-700">{errore}</p>}
      {righe !== colonne && !dati && !errore && <div className="rounded-lg bg-gray-50 p-6 text-center text-sm text-gray-400">Calcolo in corso...</div>}
      {dati && dati.righe.length === 0 && <div className="rounded-lg bg-gray-50 p-6 text-center text-sm text-gray-400">Nessun dato con questi filtri.</div>}
      {dati && dati.righe.length > 0 && (
        <div className={`overflow-x-auto rounded-lg border ${caricamento ? 'opacity-60' : ''}`}>
          <table className="w-full border-collapse text-sm">
            <thead className="bg-gray-50 text-xs text-gray-600">
              <tr>
                <th className="sticky left-0 z-10 bg-gray-50 px-3 py-2 text-left font-semibold uppercase">{etichetta(righe)} \ {etichetta(colonne)}</th>
                {dati.colonne.map(colonna => (
                  <th key={colonna.label} className="min-w-[6.5rem] max-w-[10rem] px-2 py-2 text-right align-bottom font-semibold">
                    <span className="block break-words" title={colonna.label}>{colonna.label}</span>
                  </th>
                ))}
                {dati.altroColonne && <th className="min-w-[6rem] px-2 py-2 text-right align-bottom font-semibold text-gray-500">{ALTRO}</th>}
                <th className="min-w-[7rem] px-3 py-2 text-right align-bottom font-bold uppercase">Totale</th>
              </tr>
            </thead>
            <tbody>
              {dati.righe.map(riga => (
                <tr key={riga.label} className="border-t">
                  <th scope="row" className="sticky left-0 z-10 max-w-[16rem] bg-white px-3 py-1.5 text-left font-medium">
                    <button type="button" onClick={() => clicca(riga.label, null)} title={`Filtra ${riga.label}`} className="break-words text-left hover:text-primary hover:underline">
                      {riga.label}
                    </button>
                  </th>
                  {riga.valori.map((valore, indice) => (
                    <td key={dati.colonne[indice].label} className="p-0 text-right tabular-nums">
                      <button
                        type="button"
                        disabled={!valore}
                        onClick={() => clicca(riga.label, dati.colonne[indice].label)}
                        title={`${riga.label} · ${dati.colonne[indice].label}: ${formatKg(valore)} kg`}
                        style={sfondo(valore)}
                        className="block w-full px-2 py-1.5 text-right hover:outline hover:outline-2 hover:outline-primary disabled:cursor-default disabled:text-gray-300"
                      >
                        {mostra(valore)}
                      </button>
                    </td>
                  ))}
                  {dati.altroColonne && <td className="px-2 py-1.5 text-right tabular-nums text-gray-500">{mostra(riga.altro)}</td>}
                  <td className="bg-gray-50 px-3 py-1.5 text-right font-semibold tabular-nums">{mostra(riga.totale)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t-2 bg-gray-50 font-semibold">
                <th scope="row" className="sticky left-0 z-10 bg-gray-50 px-3 py-2 text-left uppercase">Totale</th>
                {dati.colonne.map(colonna => (
                  <td key={colonna.label} className="px-2 py-2 text-right tabular-nums">
                    <button type="button" onClick={() => onFiltra?.([{ dim: colonne, label: colonna.label }])} title={`Filtra ${colonna.label}`} className="hover:text-primary hover:underline">
                      {mostra(colonna.totale)}
                    </button>
                  </td>
                ))}
                {dati.altroColonne && <td className="px-2 py-2 text-right tabular-nums text-gray-500">{mostra(dati.totaleAltro)}</td>}
                <td className="px-3 py-2 text-right font-bold tabular-nums">{mostra(dati.totale)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}
      <p className="text-[11px] text-gray-400">
        Righe: prime {top} voci. Colonne: prime {MAX_COLONNE} voci, le altre in "{ALTRO}". Clic su una cella o un totale per applicare il filtro.
      </p>
    </section>
  )
}
