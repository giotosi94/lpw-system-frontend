import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import api from '../../services/api'
import { errorText } from './KpiUi'
import HoshinGrid from '../hoshin/HoshinGrid'
import { righeDelPilastro } from '../hoshin/hoshinUtils'

export default function HoshinKpiTab({ pillar }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const res = await api.get('/pillars/hoshin')
      setData(res.data)
    } catch (err) {
      setError(errorText(err, 'Impossibile caricare l’Hoshin Kanri.'))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  if (loading && !data) return <div className="lpw-card p-12 text-center text-gray-400">Caricamento Hoshin Kanri...</div>
  if (error && !data) {
    return (
      <div role="alert" className="lpw-card p-8 text-center space-y-3">
        <p className="text-sm text-red-700">{error}</p>
        <button type="button" onClick={load} className="px-4 py-2 border rounded-lg text-sm hover:bg-gray-50">Riprova</button>
      </div>
    )
  }

  const righe = righeDelPilastro(data.righe, pillar.sigla)

  return (
    <div className="lpw-card p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="lpw-section-title flex-1">Hoshin Kanri del pilastro {pillar.sigla}</h3>
        <Link to="/pillars/hoshin" className="rounded-lg border border-warm-border bg-white px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50">Apri Hoshin Kanri</Link>
      </div>
      <HoshinGrid
        righe={righe}
        config={data.config}
        ariaLabel={`Hoshin Kanri del pilastro ${pillar.sigla}`}
        emptyText={`Nessuna riga dell’Hoshin Kanri collegata a ${pillar.sigla}.`}
      />
    </div>
  )
}
