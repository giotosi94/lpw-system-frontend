import { useEffect, useRef, useState } from 'react'
import { RefreshCw, Upload } from 'lucide-react'
import api from '../../services/api'
import { useAuth } from '../../context/AuthContext'
import DeploymentPivot from '../deployment/DeploymentPivot'
import { formatKg, normalizzaLayout } from '../deployment/deploymentPivotUtils'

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

const LAYOUT_INIZIALE = { righe: ['centro_lavoro', 'desc_comp'], filtri: {} }
const MAX_RIGHE = 3

const formatData = valore => {
  if (!valore) return '-'
  const data = new Date(valore)
  if (Number.isNaN(data.getTime())) return String(valore)
  return data.toLocaleString('it-IT', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

export default function WasteReworkPareto({ items = [], config, onApply, onConfigChange, locked = false, periodo = null }) {
  const { isAdmin } = useAuth()
  const [layout, setLayout] = useState(() => normalizzaLayout(config?.pivot, CAMPI.map(item => item.value), MAX_RIGHE, LAYOUT_INIZIALE))
  const [info, setInfo] = useState(null)
  const [errore, setErrore] = useState('')
  const [sincronizzando, setSincronizzando] = useState(false)
  const [versione, setVersione] = useState(0)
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
    if (primoRender.current) {
      primoRender.current = false
      return
    }
    if (onApply || !onConfigChange) return
    onConfigChange({ ...(config || {}), pivot: layout, unita: 'kg' })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chiaveLayout])

  const caricaDati = async (corrente) => {
    const filtriAttivi = {}
    Object.entries(corrente.filtri).forEach(([campo, voci]) => { if (voci.length) filtriAttivi[campo] = voci })
    const params = { righe: corrente.righe.join(',') }
    if (Object.keys(filtriAttivi).length) params.filtri = JSON.stringify(filtriAttivi)
    if (meseDa) params.mese_da = meseDa
    if (meseA) params.mese_a = meseA
    const res = await api.get('/waste-rework/pivot', { params })
    return res.data
  }

  const caricaValori = async (campo) => {
    const res = await api.get('/waste-rework/valori', { params: { campo } })
    return res.data || []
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
      await api.post('/waste-rework/sync', formData, { headers: { 'Content-Type': 'multipart/form-data' }, timeout: 300000 })
      await caricaInfo()
      setVersione(n => n + 1)
    } catch (err) {
      setErrore(err.response?.data?.detail || 'La sincronizzazione non ha risposto in tempo: potrebbe essere ancora in corso. Attendi un minuto e ricarica la pagina.')
    } finally {
      setSincronizzando(false)
    }
  }

  const applica = ({ elementi, dati, focus }) => {
    if (!elementi.length) return
    if (items.length > 0 && !confirm(`Il Loss Deployment contiene già ${items.length} categorie. Sostituirle con quelle di questo Pareto?`)) return
    const adesso = Date.now()
    onApply(elementi.map((elemento, indice) => ({ id: `wr_${adesso}_${indice}`, label: elemento.label, value: elemento.value, fonte: 'waste_rework' })))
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

  const piede = ({ elementi, dati, caricamento, focus, livello, nomeCampo }) => {
    if (!onApply) return null
    return (
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-yellow-200 bg-yellow-50 px-3 py-2">
        <p className="text-xs text-yellow-800">
          {config?.estratto_il ? `Ultimo Pareto salvato nel Loss Deployment: ${formatData(config.estratto_il)}, ${formatKg(config.totale_kg)} kg.` : 'Il Pareto mostrato qui non è ancora salvato nel Loss Deployment.'}
          {livello ? ` Verrà salvato l'ultimo Pareto in basso (${[...livello.percorso, nomeCampo(livello.campo)].join(' › ')}).` : ''}
          {' '}Poi Salva il Kaizen.
        </p>
        <button
          type="button"
          onClick={() => applica({ elementi, dati, focus })}
          disabled={!elementi.length || caricamento}
          className="rounded-lg bg-primary px-3 py-2 text-sm font-medium text-white hover:bg-primary-light disabled:opacity-50"
        >
          Usa nel Loss Deployment
        </button>
      </div>
    )
  }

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
          {isAdmin ? 'Carica il file Waste & Rework per generare il Pareto.' : 'I dati Waste & Rework non sono ancora stati caricati. Chiedi a un amministratore di sincronizzare il file.'}
        </div>
      ) : (
        <DeploymentPivot
          campi={CAMPI}
          layout={layout}
          onLayoutChange={setLayout}
          caricaDati={caricaDati}
          caricaValori={caricaValori}
          chiaveDati={`${meseDa}|${meseA}`}
          versione={versione}
          locked={locked}
          maxRighe={MAX_RIGHE}
          renderFooter={piede}
        />
      )}
    </div>
  )
}
