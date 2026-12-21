import { useEffect, useMemo, useRef, useState } from 'react'
import api from '../../services/api'
import ParetoChart from '../pillar/ParetoChart'
import DeploymentPivot from '../deployment/DeploymentPivot'
import { aggregaLocale, formatKg, normalizzaLayout, valoriDistinti } from '../deployment/deploymentPivotUtils'

const STAIN_TIPI = [
  { id: 'rework', label: 'Rework' },
  { id: 'scarto', label: 'Scarto' },
  { id: 'non_classificato', label: 'Altre causali' },
]

const CAMPI = [
  { value: 'causale', label: 'Causale' },
  { value: 'tipo', label: 'Tipo di perdita' },
  { value: 'prodotto', label: 'Prodotto' },
  { value: 'articolo', label: 'Articolo' },
  { value: 'mese', label: 'Mese' },
  { value: 'giorno', label: 'Giorno' },
]

const LAYOUT_INIZIALE = { righe: ['causale', 'prodotto'], filtri: {} }
const MAX_RIGHE = 3
const VUOTO = '(vuoto)'
const label = 'block text-xs font-bold text-gray-600 uppercase mb-1'
const input = 'w-full min-w-0 border rounded-lg px-3 py-2 text-sm bg-white'

const nomeTipo = id => STAIN_TIPI.find(item => item.id === id)?.label || id

export function recordsDaDettaglio(dettaglio) {
  return (Array.isArray(dettaglio) ? dettaglio : []).map(riga => ({
    causale: [riga.codice, riga.causale].filter(Boolean).join(' - ') || 'Senza causale',
    tipo: nomeTipo(riga.tipo),
    prodotto: riga.prodotto || 'Prodotto non indicato',
    articolo: riga.articolo || '',
    mese: String(riga.data || '').slice(0, 7),
    giorno: String(riga.data || ''),
    kg: Number(riga.kg) || 0,
  }))
}

export default function StainPareto({ meta, config, onConfigChange, onLoad, salvate = [], locked = false, periodo = null }) {
  const [linee, setLinee] = useState([])
  const [form, setForm] = useState(() => ({
    linea: meta?.linea || '',
    tipi: Array.isArray(meta?.tipi) && meta.tipi.length ? meta.tipi : STAIN_TIPI.map(item => item.id),
  }))
  const [busy, setBusy] = useState(false)
  const [errore, setErrore] = useState('')
  const [dettaglio, setDettaglio] = useState(null)
  const [versione, setVersione] = useState(0)
  const [layout, setLayout] = useState(() => normalizzaLayout(config, CAMPI.map(item => item.value), MAX_RIGHE, LAYOUT_INIZIALE))
  const primoRender = useRef(true)
  const chiaveLayout = JSON.stringify(layout)

  useEffect(() => {
    let attivo = true
    api.get('/stain/linee')
      .then(res => { if (attivo) setLinee(res.data || []) })
      .catch(err => { if (attivo) setErrore(err.response?.data?.detail || 'Impossibile caricare le linee STAIN') })
    return () => { attivo = false }
  }, [])

  useEffect(() => {
    if (primoRender.current) {
      primoRender.current = false
      return
    }
    if (onConfigChange) onConfigChange(layout)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chiaveLayout])

  const records = useMemo(() => recordsDaDettaglio(dettaglio), [dettaglio])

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
      const accettato = onLoad(items, { ...form, dal, al, totale_kg: res.data?.totale_kg ?? null, caricato_il: new Date().toISOString() })
      if (accettato !== false) {
        setDettaglio(Array.isArray(res.data?.dettaglio) ? res.data.dettaglio : [])
        setVersione(prec => prec + 1)
      }
    } catch (err) {
      setErrore(err.response?.data?.detail || (err.code === 'ECONNABORTED' ? 'Tempo scaduto: riduci il periodo e riprova' : 'Caricamento STAIN non riuscito'))
    } finally {
      setBusy(false)
    }
  }

  const caricaDati = async corrente => aggregaLocale(records, corrente.righe, corrente.filtri, VUOTO)
  const caricaValori = async campo => valoriDistinti(records, campo, VUOTO)

  return (
    <div className="space-y-4">
      <div className="rounded-lg border bg-gray-50 p-3 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className={label} htmlFor="std-stain-linea">Linea STAIN</label>
            <select id="std-stain-linea" value={form.linea} disabled={locked || busy} onChange={event => setForm({ ...form, linea: event.target.value })} className={input}>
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

      {dettaglio ? (
        <DeploymentPivot
          campi={CAMPI}
          layout={layout}
          onLayoutChange={setLayout}
          caricaDati={caricaDati}
          caricaValori={caricaValori}
          chiaveDati={String(versione)}
          versione={versione}
          locked={locked}
          maxRighe={MAX_RIGHE}
          titoloGrafico="Pareto STAIN"
        />
      ) : salvate.length > 0 ? (
        <div className="space-y-2">
          <ParetoChart
            losses={salvate.map(item => ({ id: item.id, label: item.label, value: Number(item.value) || 0 }))}
            title="Pareto STAIN · Causale"
            subtitle="Ultimo caricamento salvato - kg"
            unit="kg"
            soloBarre
            formatValue={formatKg}
          />
          <p className="text-center text-xs text-gray-500">Per esplorare i dati con la pivot premi “Carica da STAIN”.</p>
        </div>
      ) : (
        <div className="bg-gray-50 rounded-lg p-8 text-center text-sm text-gray-400">Nessuna perdita: carica i dati da STAIN.</div>
      )}
    </div>
  )
}
