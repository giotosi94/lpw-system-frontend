import { useEffect, useState } from 'react'
import { Plus, X } from 'lucide-react'
import api from '../../services/api'

const CAUSE = [
  'Lack of knowledge',
  'Distraction',
  'Overconfidence/Immaturity/Poor risk awareness',
  'Misunderstanding/Misjudgement',
]
const VUOTO = { lineaId: '', problema: '', causa: '' }
const CONTROL = 'w-full min-w-0 rounded-md border border-gray-200 bg-white px-2 py-1.5 text-xs text-gray-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary'

function elencoLinee(reparti) {
  return reparti.flatMap(reparto => {
    if (!Array.isArray(reparto?.linee)) return []
    const nome = reparto.nome || 'Reparto'
    const repartoId = reparto.id ?? reparto._id ?? nome
    return reparto.linee.flatMap(linea => {
      if (!linea?.nome || linea.attivo === false || linea.is_active === false) return []
      return [{ id: JSON.stringify([repartoId, linea.id ?? linea.nome]), nome: linea.nome, reparto: nome }]
    })
  })
}

export default function ErroriManodoperaWidget({ config = {}, editMode = false, onChange }) {
  const [form, setForm] = useState(VUOTO)
  const [catalogo, setCatalogo] = useState({ stato: 'loading', linee: [] })
  const [retry, setRetry] = useState(0)
  const righe = Array.isArray(config.erroriManodopera) ? config.erroriManodopera : []
  const selectedLine = catalogo.linee.find(linea => linea.id === form.lineaId)
  const puoModificare = editMode && typeof onChange === 'function'
  const puoAggiungere = puoModificare && Boolean(selectedLine && form.problema.trim() && CAUSE.includes(form.causa))

  useEffect(() => {
    if (!editMode) {
      setForm(VUOTO)
      return
    }
    let active = true
    setCatalogo({ stato: 'loading', linee: [] })
    api.get('/reparti/').then(({ data }) => {
      if (!Array.isArray(data)) throw new Error('Anagrafica non valida')
      if (active) setCatalogo({ stato: 'ready', linee: elencoLinee(data) })
    }).catch(() => {
      if (active) setCatalogo({ stato: 'error', linee: [] })
    })
    return () => { active = false }
  }, [editMode, retry])

  const add = event => {
    event.preventDefault()
    if (!puoAggiungere) return
    onChange({ erroriManodopera: [...righe, {
      id: globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`,
      lineaId: selectedLine.id,
      linea: selectedLine.nome,
      reparto: selectedLine.reparto,
      problema: form.problema.trim(),
      causa: form.causa,
    }] })
    setForm(VUOTO)
  }

  return (
    <section className="flex h-full min-w-0 flex-col overflow-hidden rounded-xl border border-gray-200 bg-white p-2.5 shadow-sm">
      <h3 className={`shrink-0 truncate border-b pb-1.5 text-sm font-semibold ${editMode ? 'pr-14' : ''}`}>
        {config.titolo || 'Errori manodopera'}
      </h3>
      <div className="errori-manodopera-controls min-h-0 flex-1 overflow-y-auto">
        {puoModificare && (
          <form onSubmit={add} className="grid gap-1.5 border-b py-2">
            <select aria-label="Linea" className={CONTROL} value={form.lineaId} required disabled={!catalogo.linee.length} onChange={event => {
              const lineaId = event.target.value
              setForm(previous => ({ ...previous, lineaId }))
            }}>
              <option value="">{catalogo.stato === 'loading' ? 'Caricamento linee…' : catalogo.stato === 'error' ? 'Linee non disponibili' : catalogo.linee.length ? 'Linea' : 'Nessuna linea disponibile'}</option>
              {catalogo.linee.map(linea => <option key={linea.id} value={linea.id}>{linea.nome} · {linea.reparto}</option>)}
            </select>
            {catalogo.stato === 'error' && <button className="justify-self-start text-xs text-primary underline" type="button" onClick={() => setRetry(value => value + 1)}>Riprova</button>}
            <input aria-label="Problema" placeholder="Problema (senza nomi)" className={CONTROL} required maxLength={300} value={form.problema} onChange={event => {
              const problema = event.target.value
              setForm(previous => ({ ...previous, problema }))
            }} />
            <div className="flex min-w-0 items-center gap-1.5">
              <select aria-label="Causa" className={CONTROL} required value={form.causa} onChange={event => {
                const causa = event.target.value
                setForm(previous => ({ ...previous, causa }))
              }}>
                <option value="">Causa</option>
                {CAUSE.map(causa => <option key={causa} value={causa}>{causa}</option>)}
              </select>
              <button type="submit" disabled={!puoAggiungere} aria-label="Aggiungi riga" title="Aggiungi riga" className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-primary text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-40">
                <Plus size={16} aria-hidden="true" />
              </button>
            </div>
          </form>
        )}
        {righe.length === 0 ? <p className="py-2 text-xs text-gray-500">Nessun problema registrato</p> : (
          <ul className="divide-y divide-gray-100">
            {righe.map(riga => (
              <li key={riga.id} className="flex items-start gap-1.5 py-1.5 text-xs">
                <div className="min-w-0 flex-1 break-words">
                  <p className="font-semibold text-gray-800">{riga.linea} <span className="font-normal text-gray-500">· {riga.reparto}</span></p>
                  <p className="text-gray-800">{riga.problema}</p>
                  <p className="text-gray-600">{riga.causa}</p>
                </div>
                {puoModificare && <button type="button" aria-label={`Rimuovi riga ${riga.linea}`} title="Rimuovi riga" className="shrink-0 rounded p-1 text-gray-500 hover:bg-gray-100 hover:text-red-700" onClick={() => onChange({ erroriManodopera: righe.filter(item => item.id !== riga.id) })}><X size={14} aria-hidden="true" /></button>}
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  )
}
