import { useMemo, useState } from 'react'
import { PillarTag } from './SteeringUi'
import { DESTINAZIONI, raggruppaArgomenti, raggruppaPerPilastro } from './riunioniUtils'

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
  if (gruppi.length <= 1 && (!gruppi[0] || !gruppi[0].pillar)) return <ul className="space-y-2">{voci.map(render)}</ul>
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

function Punto({ punto, sezione, chiusa, onEsito }) {
  return (
    <li className="flex flex-wrap items-start gap-x-3 gap-y-1 py-1.5 text-sm text-gray-700">
      <div className="min-w-[16rem] flex-1">
        <span className="break-words">{punto.testo}</span>
        {punto.esiti.length > 0 && (
          <span className="mt-1 flex flex-wrap gap-1.5">
            {punto.esiti.map(esito => (
              <span key={`${esito.tipo}-${esito.rif_id}`} title={esito.label} className="rounded-full bg-green-100 px-2 py-0.5 text-xs font-medium text-green-800">→ {DESTINAZIONI[esito.tipo] || esito.tipo}</span>
            ))}
          </span>
        )}
      </div>
      {!chiusa && (
        <div className="flex shrink-0 gap-1.5">
          <button type="button" onClick={() => onEsito('hot-issue', punto, sezione)} aria-label={`Hot issue da: ${punto.testo}`} className="rounded border border-warm-border bg-white px-2 py-0.5 text-xs hover:bg-gray-50">Hot issue</button>
          <button type="button" onClick={() => onEsito('decisione', punto, sezione)} aria-label={`Decisione da: ${punto.testo}`} className="rounded border border-warm-border bg-white px-2 py-0.5 text-xs hover:bg-gray-50">Decisione</button>
          <button type="button" onClick={() => onEsito('azione', punto, sezione)} aria-label={`Azione da: ${punto.testo}`} className="rounded border border-warm-border bg-white px-2 py-0.5 text-xs hover:bg-gray-50">Azione</button>
        </div>
      )}
    </li>
  )
}

function Argomento({ sezione, aperto, selezionato, onSeleziona, pillars, chiusa, onAssegna, onEsito, mostraGiorno }) {
  const [visibile, setVisibile] = useState(aperto)
  return (
    <li className="border-b border-warm-border last:border-b-0">
      <div className="flex flex-wrap items-center gap-2 py-2">
        {!chiusa && <input type="checkbox" checked={selezionato} onChange={event => onSeleziona(sezione._id, event.target.checked)} aria-label={`Seleziona l'argomento ${sezione.titolo}`} />}
        <button type="button" onClick={() => setVisibile(valore => !valore)} aria-expanded={visibile} className="flex min-w-[10rem] flex-1 items-center gap-2 text-left text-sm font-medium hover:text-primary">
          <span aria-hidden="true" className="w-3 text-xs text-gray-400">{visibile ? '▾' : '▸'}</span>
          <span>{sezione.titolo}</span>
          <span className="text-xs font-normal text-gray-400">({sezione.punti.length})</span>
        </button>
        {mostraGiorno && sezione.gruppo && <span className="text-xs uppercase tracking-wide text-gray-400">{sezione.gruppo}</span>}
        {chiusa
          ? <PillarTag sigla={sezione.pillar_sigla} color={sezione.pillar_color} />
          : <SelectPilastro valore={sezione.pillar_id} pillars={pillars} onChange={valore => onAssegna([sezione._id], valore)} etichetta={`Pilastro dell'argomento ${sezione.titolo}`} />}
      </div>
      {visibile && (
        <ul className="mb-3 ml-6 divide-y divide-warm-border/60">
          {sezione.punti.map(punto => <Punto key={punto._id} punto={punto} sezione={sezione} chiusa={chiusa} onEsito={onEsito} />)}
        </ul>
      )}
    </li>
  )
}

export default function SteeringNote({ riunione, chiusa, onAssegna, onElimina, onEsito }) {
  const [vista, setVista] = useState('pilastro')
  const [apriTutto, setApriTutto] = useState(false)
  const [versione, setVersione] = useState(0)
  const [selezione, setSelezione] = useState([])
  const [destinazione, setDestinazione] = useState('')
  const [errore, setErrore] = useState('')
  const [occupato, setOccupato] = useState(false)
  const pillars = riunione.pillars
  const sezioni = riunione.sezioni
  const gruppiPilastro = useMemo(() => raggruppaPerPilastro(sezioni, pillars), [sezioni, pillars])
  const gruppiGiorno = useMemo(() => raggruppaArgomenti(sezioni), [sezioni])
  const idsValidi = useMemo(() => new Set(sezioni.map(sezione => sezione._id)), [sezioni])
  const scelti = selezione.filter(id => idsValidi.has(id))

  function imposta(valore) {
    setApriTutto(valore)
    setVersione(corrente => corrente + 1)
  }

  function seleziona(id, valore) {
    setSelezione(corrente => (valore ? [...new Set([...corrente, id])] : corrente.filter(voce => voce !== id)))
  }

  function selezionaGruppo(voci, valore) {
    const ids = voci.map(voce => voce._id)
    setSelezione(corrente => (valore ? [...new Set([...corrente, ...ids])] : corrente.filter(voce => !ids.includes(voce))))
  }

  async function assegna(ids, pillarId) {
    if (occupato) return
    setOccupato(true)
    setErrore('')
    try {
      await onAssegna(ids, pillarId)
      setSelezione(corrente => corrente.filter(id => !ids.includes(id)))
    } catch (err) {
      setErrore(err.message)
    } finally {
      setOccupato(false)
    }
  }

  const riga = sezione => (
    <Argomento
      key={`${versione}-${sezione._id}`}
      sezione={sezione}
      aperto={apriTutto}
      selezionato={selezione.includes(sezione._id)}
      onSeleziona={seleziona}
      pillars={pillars}
      chiusa={chiusa}
      onAssegna={assegna}
      onEsito={onEsito}
      mostraGiorno={vista === 'pilastro'}
    />
  )

  return (
    <section className="lpw-card p-4 space-y-3" aria-label="Note">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="lpw-section-title flex-1">Note</h3>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex gap-1 rounded-lg border border-warm-border bg-white p-0.5" role="group" aria-label="Come raggruppare le note">
            <button type="button" aria-pressed={vista === 'pilastro'} onClick={() => setVista('pilastro')} className={`rounded-md px-3 py-1 text-xs font-medium ${vista === 'pilastro' ? 'bg-primary text-white' : 'text-gray-700 hover:bg-gray-100'}`}>Per pilastro</button>
            <button type="button" aria-pressed={vista === 'giorno'} onClick={() => setVista('giorno')} className={`rounded-md px-3 py-1 text-xs font-medium ${vista === 'giorno' ? 'bg-primary text-white' : 'text-gray-700 hover:bg-gray-100'}`}>Per giorno</button>
          </div>
          <button type="button" onClick={() => imposta(!apriTutto)} className="rounded-lg border border-warm-border bg-white px-3 py-1 text-xs hover:bg-gray-50">{apriTutto ? 'Chiudi tutto' : 'Apri tutto'}</button>
          {!chiusa && <button type="button" onClick={onElimina} className="rounded-lg border border-red-200 bg-white px-3 py-1 text-xs text-red-700 hover:bg-red-50">Elimina note</button>}
        </div>
      </div>

      {!chiusa && scelti.length > 0 && (
        <div role="region" aria-label="Assegnazione" className="flex flex-wrap items-center gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm">
          <span className="font-medium">{scelti.length} {scelti.length === 1 ? 'argomento selezionato' : 'argomenti selezionati'}</span>
          <select aria-label="Pilastro da assegnare" value={destinazione} onChange={event => setDestinazione(event.target.value)} className="rounded-lg border border-warm-border bg-white px-2 py-1 text-sm">
            <option value="">Senza pilastro</option>
            {pillars.map(pilastro => <option key={pilastro._id} value={pilastro._id}>{pilastro.sigla} · {pilastro.label}</option>)}
          </select>
          <button type="button" onClick={() => assegna(scelti, destinazione)} disabled={occupato} className="rounded-lg bg-primary px-3 py-1 text-sm text-white hover:bg-primary-light disabled:opacity-50">{occupato ? 'Salvo...' : 'Assegna'}</button>
          <button type="button" onClick={() => setSelezione([])} className="rounded-lg border border-warm-border bg-white px-3 py-1 text-sm hover:bg-gray-50">Deseleziona</button>
        </div>
      )}
      {errore && <p role="alert" className="text-sm text-red-700">{errore}</p>}

      {vista === 'pilastro' && gruppiPilastro.map(gruppo => (
        <div key={gruppo.pillar ? gruppo.pillar._id : 'senza'} className="space-y-1">
          <h4 className="flex items-center gap-2 border-b border-warm-border pb-1 text-sm font-semibold">
            {!chiusa && <input type="checkbox" checked={gruppo.voci.every(voce => selezione.includes(voce._id))} onChange={event => selezionaGruppo(gruppo.voci, event.target.checked)} aria-label={`Seleziona gli argomenti: ${gruppo.pillar ? gruppo.pillar.sigla : 'Senza pilastro'}`} />}
            {gruppo.pillar ? <PillarTag sigla={gruppo.pillar.sigla} color={gruppo.pillar.color} label={gruppo.pillar.label} /> : <span className="text-gray-500">Senza pilastro</span>}
            <span className="text-xs font-normal text-gray-500">({gruppo.voci.length} {gruppo.voci.length === 1 ? 'argomento' : 'argomenti'})</span>
          </h4>
          <ul>{gruppo.voci.map(riga)}</ul>
        </div>
      ))}

      {vista === 'giorno' && gruppiGiorno.map((gruppo, indice) => (
        <div key={`${gruppo.etichetta}-${indice}`}>
          {gruppo.etichetta && <h4 className="mb-1 mt-3 text-sm font-semibold uppercase tracking-wide text-gray-500">{gruppo.etichetta}</h4>}
          <ul>{gruppo.argomenti.map(riga)}</ul>
        </div>
      ))}
    </section>
  )
}
