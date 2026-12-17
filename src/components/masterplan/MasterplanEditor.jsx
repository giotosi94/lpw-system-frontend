import { useEffect, useRef, useState } from 'react'
import { Link2, X } from 'lucide-react'
import api from '../../services/api'
import UserPicker from '../UserPicker'
import { emptyForm, formToPayload, perditeDiCategoria, rigaToForm } from './masterplanUtils'
import { Field, Modal, StatoBadge, Toggle, errorText, inputClass } from './MasterplanUi'

const ETICHETTA_TIPO = { kaizen: 'Kaizen', action_plan: 'Action Plan' }

export default function MasterplanEditor({ riga, config, pillars, stati, categorie, perdite, linee, statoDefault, coloreStato, onClose, onSave }) {
  const [form, setForm] = useState(() => (riga ? rigaToForm(riga) : emptyForm(statoDefault)))
  const aperturaIniziale = useRef(form.apertura)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [tipoRicerca, setTipoRicerca] = useState(null)
  const [ricerca, setRicerca] = useState('')
  const [risultati, setRisultati] = useState([])
  const [caricamento, setCaricamento] = useState(false)
  const [erroreRicerca, setErroreRicerca] = useState('')
  const contatore = useRef(0)
  const colonnePersonalizzate = config.colonne.filter(colonna => colonna.custom && colonna.visibile)
  const collegamento = form.collegamento
  const statoBloccato = Boolean(collegamento && collegamento.chiuso)
  const set = patch => setForm(corrente => ({ ...corrente, ...patch }))
  const opzioniStato = [...stati]
  if (form.stato && !opzioniStato.includes(form.stato)) opzioniStato.push(form.stato)
  const etichetteCategorie = categorie.map(item => item.label)
  if (form.categoria_perdita && !etichetteCategorie.includes(form.categoria_perdita)) etichetteCategorie.push(form.categoria_perdita)
  const perditeDisponibili = perditeDiCategoria(perdite, categorie, form.categoria_perdita).map(item => item.label)
  if (form.perdita && !perditeDisponibili.includes(form.perdita)) perditeDisponibili.push(form.perdita)

  useEffect(() => { setError('') }, [form])

  useEffect(() => {
    if (!tipoRicerca) return undefined
    const numero = contatore.current + 1
    contatore.current = numero
    setCaricamento(true)
    setErroreRicerca('')
    const timer = setTimeout(async () => {
      try {
        const res = await api.get(`/masterplan/collegabili?tipo=${tipoRicerca}&q=${encodeURIComponent(ricerca.trim())}`)
        if (contatore.current === numero) setRisultati(res.data || [])
      } catch (err) {
        if (contatore.current === numero) {
          setRisultati([])
          setErroreRicerca(errorText(err, 'Ricerca non riuscita.'))
        }
      } finally {
        if (contatore.current === numero) setCaricamento(false)
      }
    }, ricerca ? 250 : 0)
    return () => clearTimeout(timer)
  }, [tipoRicerca, ricerca])

  function scegliTipo(tipo) {
    setTipoRicerca(corrente => (corrente === tipo ? null : tipo))
    setRicerca('')
    setRisultati([])
  }

  function collega(elemento) {
    setForm(corrente => ({
      ...corrente,
      collegamento: {
        tipo: elemento.tipo,
        id: elemento.id,
        numero: elemento.numero,
        titolo: elemento.titolo,
        stato: elemento.stato,
        chiuso: elemento.chiuso,
        trovato: true,
      },
      nome: corrente.nome.trim() ? corrente.nome : elemento.titolo,
      pillar_id: corrente.pillar_id || (pillars.some(pilastro => pilastro._id === elemento.pillar_id) ? elemento.pillar_id : ''),
      linea: corrente.linea.trim() ? corrente.linea : elemento.linea || '',
      categoria_perdita: corrente.categoria_perdita || elemento.categoria_perdita || '',
      perdita: corrente.categoria_perdita ? corrente.perdita : elemento.perdita || '',
      apertura: (!corrente.apertura || corrente.apertura === aperturaIniziale.current) && elemento.apertura ? elemento.apertura : corrente.apertura,
      leader: corrente.leader || elemento.leader || null,
      team: corrente.team.length ? corrente.team : (elemento.team || []),
    }))
    setTipoRicerca(null)
    setRicerca('')
    setRisultati([])
  }

  async function submit(event) {
    event.preventDefault()
    if (saving) return
    const risultato = formToPayload(form, config)
    if (risultato.error) {
      setError(risultato.error)
      return
    }
    setSaving(true)
    setError('')
    try {
      await onSave(risultato.payload)
    } catch (err) {
      setError(err.message)
      setSaving(false)
    }
  }

  return (
    <Modal title={riga ? 'Modifica progetto' : 'Nuovo progetto'} subtitle={riga ? riga.nome : 'Masterplan progetti'} onClose={onClose} wide>
      <form onSubmit={submit} className="space-y-4">
        <div className="rounded-lg border border-warm-border bg-background/40 p-3 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-gray-600">Collega a un progetto del sistema</span>
            <Toggle active={tipoRicerca === 'kaizen'} onClick={() => scegliTipo('kaizen')}>Kaizen</Toggle>
            <Toggle active={tipoRicerca === 'action_plan'} onClick={() => scegliTipo('action_plan')}>Action Plan</Toggle>
          </div>

          {collegamento && (
            <div className={`flex flex-wrap items-center gap-2 rounded-lg border px-3 py-2 text-sm ${collegamento.trovato === false ? 'border-red-300 bg-red-50' : 'border-warm-border bg-white'}`}>
              <Link2 size={15} aria-hidden="true" />
              <span className="font-semibold">{ETICHETTA_TIPO[collegamento.tipo]}</span>
              <span className="font-mono">{collegamento.numero}</span>
              <span className="min-w-0 flex-1 truncate">{collegamento.titolo}</span>
              {collegamento.trovato === false
                ? <span className="text-xs text-red-700">Il progetto collegato non esiste più</span>
                : collegamento.stato && <StatoBadge label={collegamento.stato} color={coloreStato(collegamento.stato)} />}
              <button type="button" onClick={() => set({ collegamento: null })} className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs text-gray-600 hover:bg-gray-100" aria-label="Scollega progetto">
                <X size={13} /> Scollega
              </button>
            </div>
          )}

          {tipoRicerca && (
            <div className="space-y-2">
              <input
                autoFocus
                value={ricerca}
                onChange={event => setRicerca(event.target.value)}
                maxLength={80}
                placeholder={`Cerca ${ETICHETTA_TIPO[tipoRicerca]} per numero o titolo...`}
                aria-label="Cerca progetto da collegare"
                className={inputClass}
              />
              <ul className="max-h-48 overflow-y-auto rounded-lg border border-warm-border bg-white" aria-label="Risultati della ricerca">
                {caricamento && <li className="px-3 py-2 text-sm text-gray-500">Ricerca...</li>}
                {!caricamento && erroreRicerca && <li role="alert" className="px-3 py-2 text-sm text-red-700">{erroreRicerca}</li>}
                {!caricamento && !erroreRicerca && risultati.length === 0 && <li className="px-3 py-2 text-sm text-gray-500">Nessun risultato.</li>}
                {!caricamento && risultati.map(elemento => (
                  <li key={elemento.id} className="border-b last:border-b-0">
                    <button type="button" onClick={() => collega(elemento)} className="flex w-full items-center gap-3 px-3 py-2 text-left text-sm hover:bg-blue-50">
                      <span className="font-mono shrink-0">{elemento.numero}</span>
                      <span className="min-w-0 flex-1 truncate">{elemento.titolo}</span>
                      {elemento.pillar_sigla && <span className="shrink-0 text-xs font-semibold text-gray-600">{elemento.pillar_sigla}</span>}
                      <span className="shrink-0 text-xs text-gray-500">{elemento.stato}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <p className="text-xs text-gray-500">Scegliendo un progetto si compilano da soli pillar, linea, categoria, perdita, apertura, leader e team (solo dove sono vuoti). Se il progetto collegato viene chiuso, anche questa riga risulta chiusa.</p>
        </div>

        <Field label="Nome progetto *">
          <input autoFocus={!riga} value={form.nome} onChange={event => set({ nome: event.target.value })} maxLength={300} className={inputClass} />
        </Field>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Field label="Pillar">
            <select value={form.pillar_id} onChange={event => set({ pillar_id: event.target.value })} className={inputClass}>
              <option value="">Nessuno</option>
              {pillars.map(pilastro => <option key={pilastro._id} value={pilastro._id}>{pilastro.sigla} · {pilastro.label}</option>)}
            </select>
          </Field>
          <Field label="Linea">
            <input list="mp-linee" value={form.linea} onChange={event => set({ linea: event.target.value })} maxLength={120} className={inputClass} />
            <datalist id="mp-linee">{linee.map(nome => <option key={nome} value={nome} />)}</datalist>
          </Field>
          <Field label="Status" hint={statoBloccato ? 'Il progetto collegato è chiuso: lo status risulta chiuso.' : undefined}>
            <select value={form.stato} onChange={event => set({ stato: event.target.value })} disabled={statoBloccato} className={`${inputClass} disabled:bg-gray-100`}>
              {opzioniStato.map(nome => <option key={nome} value={nome}>{nome}</option>)}
            </select>
          </Field>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Categoria perdita">
            <select value={form.categoria_perdita} onChange={event => set({ categoria_perdita: event.target.value, perdita: '' })} className={inputClass}>
              <option value="">Nessuna</option>
              {etichetteCategorie.map(nome => <option key={nome} value={nome}>{nome}</option>)}
            </select>
          </Field>
          <Field label="Perdita attaccata">
            <select value={form.perdita} onChange={event => set({ perdita: event.target.value })} disabled={!form.categoria_perdita} className={`${inputClass} disabled:bg-gray-100`}>
              <option value="">{form.categoria_perdita ? 'Nessuna' : 'Prima la categoria'}</option>
              {perditeDisponibili.map(nome => <option key={nome} value={nome}>{nome}</option>)}
            </select>
          </Field>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Field label="Data apertura">
            <input type="date" value={form.apertura} onChange={event => set({ apertura: event.target.value })} className={inputClass} />
          </Field>
          <Field label="Inizio pianificato">
            <input type="date" value={form.inizio} onChange={event => set({ inizio: event.target.value })} className={inputClass} />
          </Field>
          <Field label="Fine pianificata">
            <input type="date" value={form.fine} onChange={event => set({ fine: event.target.value })} className={inputClass} />
          </Field>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <span className="block text-xs font-medium text-gray-600 mb-1">Leader</span>
            <UserPicker value={form.leader} onChange={selezionato => set({ leader: selezionato })} mode="single" minSearchChars={1} showRoleBadge={false} placeholder="Cerca per nome o email…" />
          </div>
          <div>
            <span className="block text-xs font-medium text-gray-600 mb-1">Team members</span>
            <UserPicker value={form.team} onChange={selezionati => set({ team: Array.isArray(selezionati) ? selezionati : [] })} mode="multi" minSearchChars={1} showRoleBadge={false} placeholder="Cerca per nome o email…" />
          </div>
        </div>

        {colonnePersonalizzate.length > 0 && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {colonnePersonalizzate.map(colonna => (
              <Field key={colonna.key} label={colonna.label}>
                <input
                  value={form.extra[colonna.key] || ''}
                  onChange={event => setForm(corrente => ({ ...corrente, extra: { ...corrente.extra, [colonna.key]: event.target.value } }))}
                  maxLength={500}
                  className={inputClass}
                />
              </Field>
            ))}
          </div>
        )}

        <Field label="Note">
          <textarea value={form.note} onChange={event => set({ note: event.target.value })} rows={3} maxLength={3000} className={inputClass} />
        </Field>

        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}

        <div className="flex justify-end gap-2 border-t pt-4">
          <button type="button" onClick={onClose} disabled={saving} className="px-4 py-2 border rounded-lg text-sm disabled:opacity-50">Annulla</button>
          <button type="submit" disabled={saving} className="px-5 py-2 bg-primary text-white rounded-lg text-sm hover:bg-primary-light disabled:opacity-50">
            {saving ? 'Salvo...' : 'Salva'}
          </button>
        </div>
      </form>
    </Modal>
  )
}
