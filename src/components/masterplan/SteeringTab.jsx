import { useCallback } from 'react'
import { useSearchParams } from 'react-router-dom'
import SteeringHotIssues from '../steering/SteeringHotIssues'
import SteeringPanoramica from '../steering/SteeringPanoramica'
import SteeringRiunioni from '../steering/SteeringRiunioni'

const SEZIONI = [
  { id: 'panoramica', label: 'Panoramica' },
  { id: 'hot-issues', label: 'Hot issues' },
  { id: 'riunioni', label: 'Riunioni' },
]

export default function SteeringTab() {
  const [searchParams, setSearchParams] = useSearchParams()
  const richiesta = searchParams.get('sezione')
  const sezione = SEZIONI.some(voce => voce.id === richiesta) ? richiesta : 'panoramica'
  const pilastroId = sezione === 'panoramica' ? searchParams.get('pilastro') || '' : ''
  const filtroPillar = searchParams.get('filtro') || ''
  const riunioneId = sezione === 'riunioni' ? searchParams.get('riunione') || '' : ''

  const aggiorna = useCallback(modifiche => {
    const prossimi = new URLSearchParams(searchParams)
    Object.entries(modifiche).forEach(([chiave, valore]) => {
      if (valore) prossimi.set(chiave, valore)
      else prossimi.delete(chiave)
    })
    setSearchParams(prossimi)
  }, [searchParams, setSearchParams])

  return (
    <div className="space-y-4">
      <div className="inline-flex gap-1 rounded-lg border border-warm-border bg-white p-1" role="group" aria-label="Sezioni dello steering committee">
        {SEZIONI.map(voce => (
          <button
            key={voce.id}
            type="button"
            aria-pressed={sezione === voce.id}
            onClick={() => aggiorna({ sezione: voce.id === 'panoramica' ? '' : voce.id, pilastro: '', filtro: '', riunione: '' })}
            className={`rounded-md px-4 py-1.5 text-sm font-medium transition-colors ${sezione === voce.id ? 'bg-primary text-white' : 'text-gray-700 hover:bg-gray-100'}`}
          >
            {voce.label}
          </button>
        ))}
      </div>
      {sezione === 'panoramica' && (
        <SteeringPanoramica
          pilastroId={pilastroId}
          onApri={id => aggiorna({ pilastro: id })}
          onIndietro={() => aggiorna({ pilastro: '' })}
          onVaiHotIssues={filtro => aggiorna({ sezione: 'hot-issues', pilastro: '', filtro })}
        />
      )}
      {sezione === 'hot-issues' && <SteeringHotIssues key={filtroPillar} pillarFilter={filtroPillar} />}
      {sezione === 'riunioni' && (
        <SteeringRiunioni
          riunioneId={riunioneId}
          onApri={id => aggiorna({ riunione: id })}
          onIndietro={() => aggiorna({ riunione: '' })}
          onVaiHotIssues={() => aggiorna({ sezione: 'hot-issues', riunione: '', filtro: '' })}
        />
      )}
    </div>
  )
}
