import { useMemo, useState } from 'react'
import { PillarTag } from './SteeringUi'
import { raggruppaPerPilastro } from './riunioniUtils'

export function SelectPilastro({ valore, pillars, onChange, etichetta, disabilitato = false }) {
  return (
    <select aria-label={etichetta} value={valore || ''} onChange={event => onChange(event.target.value)} disabled={disabilitato} className="w-24 rounded-lg border border-warm-border bg-white px-2 py-1 text-sm disabled:bg-gray-100">
      <option value="">—</option>
      {pillars.map(pilastro => <option key={pilastro._id} value={pilastro._id}>{pilastro.sigla}</option>)}
    </select>
  )
}

export function ListaPerPilastro({ voci, pillars, render }) {
  const gruppi = raggruppaPerPilastro(voci, pillars)
  return (
    <div className="space-y-4">
      {gruppi.map(gruppo => (
        <div key={gruppo.pillar ? gruppo.pillar._id : 'senza'}>
          <h4 className="mb-1.5 flex items-center gap-2 text-sm font-semibold">
            {gruppo.pillar ? <PillarTag sigla={gruppo.pillar.sigla} color={gruppo.pillar.color} label={gruppo.pillar.label} /> : <span className="text-gray-500">Senza pilastro</span>}
            <span className="text-xs font-normal text-gray-500">({gruppo.voci.length})</span>
          </h4>
          <ul className="space-y-2">{gruppo.voci.map(render)}</ul>
        </div>
      ))}
    </div>
  )
}

function PilastroArgomento({ sezione, pillars, chiusa, onAssegna }) {
  if (chiusa) return <PillarTag sigla={sezione.pillar_sigla} color={sezione.pillar_color} />
  return <SelectPilastro valore={sezione.pillar_id} pillars={pillars} onChange={valore => onAssegna([sezione._id], valore)} etichetta={`Pilastro dell'argomento ${sezione.titolo}`} />
}

function Argomento({ sezione, aperto, pillars, chiusa, onAssegna, onHotIssue }) {
  const [visibile, setVisibile] = useState(aperto)
  return (
    <li className="border-b border-warm-border last:border-b-0">
      <div className="flex flex-wrap items-center gap-2 py-2">
        <button type="button" onClick={() => setVisibile(valore => !valore)} aria-expanded={visibile} className="flex min-w-[12rem] flex-1 items-center gap-2 text-left text-sm font-medium hover:text-primary">
          <span aria-hidden="true" className="w-3 text-xs text-gray-400">{visibile ? '▾' : '▸'}</span>
          <span>{sezione.titolo}</span>
        </button>
        {sezione.gruppo && <span className="text-xs uppercase tracking-wide text-gray-400">{sezione.gruppo}</span>}
        {sezione.esiti.map(esito => (
          <span key={esito.rif_id} title={esito.label} className="rounded-full bg-green-100 px-2 py-0.5 text-xs font-medium text-green-800">→ Hot issue</span>
        ))}
        <PilastroArgomento sezione={sezione} pillars={pillars} chiusa={chiusa} onAssegna={onAssegna} />
        {!chiusa && <button type="button" onClick={() => onHotIssue(sezione)} aria-label={`Hot issue da: ${sezione.titolo}`} className="rounded-lg border border-warm-border bg-white px-3 py-1 text-xs font-medium hover:bg-gray-50">Hot issue</button>}
      </div>
      {visibile && (
        <div className="mb-3 ml-6 space-y-2 text-sm text-gray-700">
          {sezione.riepilogo && <p className="text-gray-600">{sezione.riepilogo}</p>}
          {sezione.punti.length > 0 && (
            <ul className="list-disc space-y-1.5 pl-5">
              {sezione.punti.map(punto => (
                <li key={punto._id} className="break-words">
                  {punto.titolo && <span className="font-medium">{punto.titolo}: </span>}
                  {punto.testo}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </li>
  )
}

export default function SteeringNote({ riunione, chiusa, onAssegna, onElimina, onHotIssue }) {
  const [apriTutto, setApriTutto] = useState(false)
  const [versione, setVersione] = useState(0)
  const [errore, setErrore] = useState('')
  const gruppi = useMemo(() => raggruppaPerPilastro(riunione.sezioni, riunione.pillars), [riunione.sezioni, riunione.pillars])

  function imposta(valore) {
    setApriTutto(valore)
    setVersione(corrente => corrente + 1)
  }

  async function assegna(ids, pillarId) {
    setErrore('')
    try {
      await onAssegna(ids, pillarId)
    } catch (err) {
      setErrore(err.message)
    }
  }

  return (
    <section className="lpw-card p-4 space-y-3" aria-label="Note">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="lpw-section-title flex-1">Note</h3>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => imposta(!apriTutto)} className="rounded-lg border border-warm-border bg-white px-3 py-1 text-xs hover:bg-gray-50">{apriTutto ? 'Chiudi tutto' : 'Apri tutto'}</button>
          {!chiusa && <button type="button" onClick={onElimina} className="rounded-lg border border-red-200 bg-white px-3 py-1 text-xs text-red-700 hover:bg-red-50">Elimina note</button>}
        </div>
      </div>
      {errore && <p role="alert" className="text-sm text-red-700">{errore}</p>}
      {gruppi.map(gruppo => (
        <div key={gruppo.pillar ? gruppo.pillar._id : 'senza'} className="space-y-1">
          <h4 className="flex items-center gap-2 border-b border-warm-border pb-1 text-sm font-semibold">
            {gruppo.pillar ? <PillarTag sigla={gruppo.pillar.sigla} color={gruppo.pillar.color} label={gruppo.pillar.label} /> : <span className="text-gray-500">Senza pilastro</span>}
            <span className="text-xs font-normal text-gray-500">({gruppo.voci.length} {gruppo.voci.length === 1 ? 'argomento' : 'argomenti'})</span>
          </h4>
          <ul>
            {gruppo.voci.map(sezione => (
              <Argomento key={`${versione}-${sezione._id}`} sezione={sezione} aperto={apriTutto} pillars={riunione.pillars} chiusa={chiusa} onAssegna={assegna} onHotIssue={onHotIssue} />
            ))}
          </ul>
        </div>
      ))}
    </section>
  )
}
