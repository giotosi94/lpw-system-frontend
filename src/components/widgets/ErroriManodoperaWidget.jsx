import { useEffect, useRef, useState } from 'react'
import { Plus, X } from 'lucide-react'
import api from '../../services/api'

const CAUSE = [
  'Lack of knowledge',
  'Distraction',
  'Overconfidence/Immaturity/Poor risk awareness',
  'Misunderstanding/Misjudgement',
]
const VUOTO = { lineaId: '', problema: '', causa: '' }
const CONTROL = 'mt-1 w-full min-w-0 rounded-md border border-gray-200 bg-white px-2 py-2 text-sm text-gray-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary'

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

function readReparto(key) {
  try {
    return key ? window.localStorage.getItem(key) || '' : ''
  } catch {
    return ''
  }
}

function writeReparto(key, value) {
  try {
    if (key) window.localStorage.setItem(key, value)
  } catch {
    return
  }
}

function nomeReparto(value) {
  return typeof value === 'string' ? value.trim() : ''
}

function filterRows(righe, reparto) {
  return reparto ? righe.filter(riga => nomeReparto(riga.reparto) === reparto) : righe
}

export default function ErroriManodoperaWidget({ config = {}, editMode = false, onChange, onSave, disabled = false, dashboardId, widgetId }) {
  const dialogRef = useRef(null)
  const addRef = useRef(null)
  const inFlight = useRef(false)
  const [open, setOpen] = useState(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [form, setForm] = useState(VUOTO)
  const [catalogo, setCatalogo] = useState({ stato: 'loading', linee: [], reparti: [] })
  const [retry, setRetry] = useState(0)
  const righe = Array.isArray(config.erroriManodopera) ? config.erroriManodopera : []
  const filtroKey = dashboardId && widgetId ? `lpw:errori-manodopera:reparto:${JSON.stringify([dashboardId, widgetId])}` : null
  const [reparto, setReparto] = useState(() => readReparto(filtroKey))
  const reparti = [...new Set([reparto, ...catalogo.reparti, ...righe.map(riga => nomeReparto(riga.reparto))].filter(Boolean))]
    .sort((a, b) => a.localeCompare(b, 'it'))
  const righeVisibili = filterRows(righe, reparto)
  const selectedLine = catalogo.linee.find(linea => linea.id === form.lineaId)
  const canWrite = typeof (editMode ? onChange : onSave) === 'function'
  const canSubmit = canWrite && !disabled && !pending && catalogo.stato === 'ready' && Boolean(selectedLine && form.problema.trim() && CAUSE.includes(form.causa))

  useEffect(() => { setReparto(readReparto(filtroKey)) }, [filtroKey])

  useEffect(() => {
    let active = true
    setCatalogo(previous => ({ ...previous, stato: 'loading' }))
    api.get('/reparti/').then(({ data }) => {
      if (!Array.isArray(data)) throw new Error('Anagrafica non valida')
      if (active) setCatalogo({ stato: 'ready', linee: elencoLinee(data), reparti: data.map(item => nomeReparto(item?.nome)).filter(Boolean) })
    }).catch(() => {
      if (active) setCatalogo(previous => ({ ...previous, stato: 'error' }))
    })
    return () => { active = false }
  }, [retry])

  const openForm = () => {
    if (disabled || !canWrite || !dialogRef.current || dialogRef.current.open) return
    setForm(VUOTO)
    setError('')
    dialogRef.current.showModal()
    setOpen(true)
  }

  const add = async event => {
    event.preventDefault()
    if (!canSubmit || inFlight.current) return
    const patch = { erroriManodopera: [...righe, {
      id: globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`,
      lineaId: selectedLine.id,
      linea: selectedLine.nome,
      reparto: selectedLine.reparto,
      problema: form.problema.trim(),
      causa: form.causa,
    }] }
    inFlight.current = true
    setPending(true)
    setError('')
    try {
      if (editMode) onChange(patch)
      else if (!(await onSave(patch))) throw new Error('Salvataggio non riuscito')
      dialogRef.current?.close()
    } catch {
      setError('Riga non salvata. Riprova.')
    } finally {
      inFlight.current = false
      setPending(false)
    }
  }

  return (
    <section className="flex h-full min-w-0 flex-col overflow-hidden rounded-xl border border-gray-200 bg-white p-2.5 shadow-sm">
      <header className={`flex shrink-0 items-center justify-between gap-2 border-b pb-1.5 ${editMode ? 'pr-14' : ''}`}>
        <h3 className="min-w-0 truncate text-sm font-semibold">{config.titolo || 'Errori manodopera'}</h3>
        <div className="errori-manodopera-controls flex min-w-0 items-center gap-1.5">
          <select
            aria-label="Filtra per reparto"
            value={reparto}
            onChange={event => {
              const value = event.target.value
              setReparto(value)
              writeReparto(filtroKey, value)
            }}
            className="min-w-0 max-w-[10rem] rounded-md border border-gray-200 bg-white px-2 py-1 text-xs text-gray-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
          >
            <option value="">Tutti i reparti</option>
            {reparti.map(nome => <option key={nome} value={nome}>{nome}</option>)}
          </select>
          {canWrite && <button ref={addRef} type="button" title="Aggiungi riga" aria-label="Aggiungi riga" aria-haspopup="dialog" disabled={disabled || pending} onClick={openForm} className="errori-manodopera-controls inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-primary text-white hover:bg-primary-light focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-40"><Plus size={17} aria-hidden="true" /></button>}
        </div>
      </header>
      <div className="errori-manodopera-controls min-h-0 flex-1 overflow-auto" tabIndex={righeVisibili.length ? 0 : undefined} aria-label="Righe errori manodopera" role="region">
        {righeVisibili.length === 0 ? <p className="py-2 text-xs text-gray-500">{reparto ? 'Nessun problema registrato per questo reparto' : 'Nessun problema registrato'}</p> : (
          <table className="w-full text-left text-xs">
            <thead className="text-gray-500">
              <tr><th scope="col" className="px-2 py-1 font-medium">Linea</th><th scope="col" className="px-2 py-1 font-medium">Problema</th><th scope="col" className="px-2 py-1 font-medium">Causa</th>{editMode && <th scope="col"><span className="sr-only">Azioni</span></th>}</tr>
            </thead>
            <tbody className="divide-y divide-gray-100 border-t border-gray-100">
              {righeVisibili.map(riga => (
                <tr key={riga.id} className="whitespace-nowrap">
                  <td className="px-2 py-1.5 font-semibold text-gray-800">{riga.linea}{riga.reparto && <span className="font-normal text-gray-500"> · {riga.reparto}</span>}</td>
                  <td className="px-2 py-1.5 text-gray-800">{riga.problema}</td>
                  <td className="px-2 py-1.5 text-gray-600">{riga.causa}</td>
                  {editMode && <td className="pr-1">{canWrite && <button type="button" disabled={disabled} aria-label={`Rimuovi riga ${riga.linea}`} title="Rimuovi riga" className="rounded p-1 text-gray-500 hover:bg-gray-100 hover:text-red-700" onClick={() => onChange({ erroriManodopera: righe.filter(item => item.id !== riga.id) })}><X size={14} aria-hidden="true" /></button>}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      <dialog ref={dialogRef} aria-label="Aggiungi errore manodopera" onCancel={event => { if (inFlight.current) event.preventDefault() }} onClose={() => { setOpen(false); addRef.current?.focus() }} className="errori-manodopera-controls m-auto max-h-[90vh] w-[calc(100%-2rem)] max-w-md overflow-auto rounded-xl border-0 bg-white p-4 text-gray-900 shadow-xl backdrop:bg-black/40">
        <h4 className="mb-3 text-sm font-semibold">Aggiungi errore manodopera</h4>
        {open && <form onSubmit={add} className="space-y-3">
          <label className="block text-xs font-medium">Linea
            <select className={CONTROL} value={form.lineaId} required disabled={pending || !catalogo.linee.length} onChange={event => setForm({ ...form, lineaId: event.target.value })}>
              <option value="">{catalogo.stato === 'loading' ? 'Caricamento…' : catalogo.stato === 'error' ? 'Linee non disponibili' : catalogo.linee.length ? 'Seleziona linea' : 'Nessuna linea disponibile'}</option>
              {catalogo.linee.map(linea => <option key={linea.id} value={linea.id}>{linea.nome} · {linea.reparto}</option>)}
            </select>
          </label>
          {catalogo.stato === 'error' && <button type="button" className="text-xs text-primary underline" onClick={() => setRetry(value => value + 1)}>Riprova</button>}
          <label className="block text-xs font-medium">Problema
            <input className={CONTROL} placeholder="Descrivi il problema, senza nomi" required maxLength={300} disabled={pending} value={form.problema} onChange={event => setForm({ ...form, problema: event.target.value })} />
          </label>
          <label className="block text-xs font-medium">Causa
            <select className={CONTROL} required disabled={pending} value={form.causa} onChange={event => setForm({ ...form, causa: event.target.value })}>
              <option value="">Seleziona causa</option>
              {CAUSE.map(causa => <option key={causa} value={causa}>{causa}</option>)}
            </select>
          </label>
          {error && <p role="alert" className="text-xs text-red-700">{error}</p>}
          <div className="flex justify-end gap-2">
            <button type="button" disabled={pending} className="rounded border px-3 py-1.5 text-sm disabled:opacity-50" onClick={() => dialogRef.current?.close()}>Annulla</button>
            <button type="submit" disabled={!canSubmit} className="rounded bg-primary px-3 py-1.5 text-sm text-white disabled:opacity-50">{pending ? 'Salvataggio…' : 'Aggiungi'}</button>
          </div>
        </form>}
      </dialog>
    </section>
  )
}
