import { useCallback, useEffect, useRef, useState } from 'react'
import { ChevronDown, ChevronRight } from 'lucide-react'
import api from '../../services/api'
import { useAuth } from '../../context/AuthContext'
import { errorText } from './KpiUi'
import MaturityImport from './MaturityImport'
import MaturityRadar from './MaturityRadar'
import {
  aggiornaCriterio, annoSuccessivo, annoValido, classeGap, classeGapTotale, conteggio, formatData, formatGap, formatMedia, formatPct,
  gapCriterio, gapTotale, mediaAsse, mediaSezione, origineSerie, punteggioSezione, punteggioTotale, strutturaTabella, valoriDaSalvare,
} from './maturityUtils'

const COLORI_GAP = {
  rosso: 'bg-red-100 text-red-800',
  giallo: 'bg-amber-100 text-amber-800',
  verde: 'bg-green-100 text-green-800',
  azzurro: 'bg-sky-100 text-sky-800',
  neutro: 'bg-stone-100 text-stone-500',
}

const SERIE_GRAFICO = [
  { chiave: 'atteso', etichetta: 'Obiettivo', colore: '#c9a227', tratteggio: true, riempi: false },
  { chiave: 'precedente', etichetta: 'Precedente', colore: '#a5a5a5', tratteggio: false, riempi: false },
  { chiave: 'self', etichetta: 'Self', colore: '#8a5a3c', tratteggio: false, riempi: true },
  { chiave: 'audit', etichetta: 'Audit', colore: '#1f6b2a', tratteggio: false, riempi: true },
]

const LIVELLI = [0, 1, 2, 3, 4]
const buttonClass = 'rounded-lg border border-warm-border bg-white px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50 disabled:opacity-50'

function Valore({ valore, classe = 'neutro' }) {
  return (
    <span className={`inline-block min-w-[1.75rem] rounded px-1.5 py-0.5 text-center font-bold tabular-nums ${COLORI_GAP[classe]}`}>
      {valore === null || valore === undefined ? '—' : valore}
    </span>
  )
}

function Scelta({ etichetta, valore, onChange }) {
  return (
    <select
      aria-label={etichetta}
      value={valore ?? ''}
      onChange={event => onChange(event.target.value === '' ? null : Number(event.target.value))}
      className="w-16 rounded-md border bg-white px-1 py-1 text-sm"
    >
      <option value="">—</option>
      {LIVELLI.map(livello => <option key={livello} value={livello}>{livello}</option>)}
    </select>
  )
}

export default function MaturityGridTab({ pillar, color }) {
  const auth = useAuth() || {}
  const isAdmin = Boolean(auth.isAdmin) || (auth.user && auth.user.role) === 'admin'
  const [anni, setAnni] = useState(null)
  const [anno, setAnno] = useState(null)
  const [versione, setVersione] = useState(0)
  const [griglia, setGriglia] = useState(null)
  const [errore, setErrore] = useState('')
  const [avviso, setAvviso] = useState('')
  const [stato, setStato] = useState('')
  const [editMode, setEditMode] = useState(false)
  const [aperti, setAperti] = useState({})
  const [showImport, setShowImport] = useState(false)
  const grigliaRef = useRef(null)
  const annoRef = useRef(null)
  const pending = useRef(false)
  const timer = useRef(null)
  grigliaRef.current = griglia
  annoRef.current = anno

  const salva = useCallback(async () => {
    clearTimeout(timer.current)
    if (!pending.current || !grigliaRef.current || annoRef.current === null) return true
    pending.current = false
    setStato('Salvataggio...')
    try {
      await api.put(`/pillars/${pillar._id}/maturity/${annoRef.current}`, valoriDaSalvare(grigliaRef.current))
      if (!pending.current) setStato('Salvato')
      return true
    } catch (err) {
      pending.current = true
      setStato(`Non salvato: ${errorText(err, 'riprova')}`)
      return false
    }
  }, [pillar._id])

  const caricaAnni = useCallback(async scelto => {
    try {
      const res = await api.get(`/pillars/${pillar._id}/maturity`)
      const elenco = res.data || []
      setAnni(elenco)
      setAnno(scelto !== undefined ? scelto : (elenco.length ? elenco[0].anno : null))
      return elenco
    } catch (err) {
      setErrore(errorText(err, 'Impossibile caricare la Maturity Grid.'))
      setAnni([])
      return []
    }
  }, [pillar._id])

  useEffect(() => { caricaAnni() }, [caricaAnni])

  useEffect(() => {
    if (anno === null) { setGriglia(null); return undefined }
    let attivo = true
    setGriglia(null)
    api.get(`/pillars/${pillar._id}/maturity/${anno}`)
      .then(res => {
        if (!attivo) return
        setGriglia(res.data)
        pending.current = false
        setStato('')
      })
      .catch(err => { if (attivo) setErrore(errorText(err, 'Impossibile caricare la griglia.')) })
    return () => { attivo = false }
  }, [anno, versione, pillar._id])

  useEffect(() => () => {
    clearTimeout(timer.current)
    if (pending.current && grigliaRef.current && annoRef.current !== null) {
      api.put(`/pillars/${pillar._id}/maturity/${annoRef.current}`, valoriDaSalvare(grigliaRef.current)).catch(() => {})
    }
  }, [pillar._id])

  function segna() {
    pending.current = true
    setStato('Modifiche non salvate')
    clearTimeout(timer.current)
    timer.current = setTimeout(salva, 700)
  }

  function cambia(criterioId, patch) {
    setGriglia(prec => aggiornaCriterio(prec, criterioId, patch))
    segna()
  }

  function cambiaData(campo, valore) {
    setGriglia(prec => ({ ...prec, date: { ...(prec.date || {}), [campo]: valore || null } }))
    segna()
  }

  async function cambiaAnno(valore) {
    await salva()
    setErrore('')
    setAvviso('')
    setAnno(Number(valore))
  }

  async function finisciModifica() {
    await salva()
    setEditMode(false)
  }

  async function nuovoAnno() {
    const risposta = window.prompt('Anno della nuova Maturity Grid', String(annoSuccessivo(anni || [])))
    if (risposta === null) return
    if (!annoValido(risposta)) { setErrore('Indica un anno tra 2000 e 2100.'); return }
    await salva()
    setErrore('')
    try {
      await api.post(`/pillars/${pillar._id}/maturity/${Number(risposta)}/create`)
      setAvviso(`Creata la Maturity Grid ${risposta}: l’Audit dell’anno prima è diventato il Precedente, il Self è vuoto.`)
      await caricaAnni(Number(risposta))
    } catch (err) {
      setErrore(errorText(err, 'Creazione non riuscita.'))
    }
  }

  async function eliminaAnno() {
    if (!window.confirm(`Eliminare la Maturity Grid ${anno} di ${pillar.sigla}?\n\nL’operazione non si può annullare.`)) return
    clearTimeout(timer.current)
    pending.current = false
    try {
      await api.delete(`/pillars/${pillar._id}/maturity/${anno}`)
      setAvviso(`Maturity Grid ${anno} eliminata.`)
      setErrore('')
      await caricaAnni()
    } catch (err) {
      setErrore(errorText(err, 'Eliminazione non riuscita.'))
    }
  }

  async function avviaImport() {
    await salva()
    setShowImport(true)
  }

  async function importFinito(annoImportato, sostituita) {
    setShowImport(false)
    pending.current = false
    setErrore('')
    setAvviso(sostituita ? `Maturity Grid ${annoImportato} sostituita con il file.` : `Maturity Grid ${annoImportato} importata.`)
    setVersione(prec => prec + 1)
    await caricaAnni(annoImportato)
  }

  const alterna = id => setAperti(prec => ({ ...prec, [id]: !prec[id] }))
  const impostaTutti = valore => {
    const prossimo = {}
    if (valore && griglia) griglia.criteri.forEach(criterio => { prossimo[criterio.id] = true })
    setAperti(prossimo)
  }

  if (anni === null) return <div className="lpw-card p-12 text-center text-gray-400">Caricamento Maturity Grid...</div>

  const modale = showImport && (
    <MaturityImport pillar={pillar} anniEsistenti={(anni || []).map(voce => voce.anno)} onClose={() => setShowImport(false)} onDone={importFinito} />
  )

  if (anni.length === 0) {
    return (
      <div className="lpw-card p-8 text-center space-y-3">
        <h3 className="text-lg font-bold">Maturity Grid · {pillar.sigla}</h3>
        <p className="text-sm text-gray-500">Non c’è ancora nessuna griglia per questo pilastro. Importa il file Excel con la griglia del pilastro: criteri, livelli, obiettivo e valutazioni vengono letti dal file.</p>
        {errore && <p role="alert" className="text-sm text-red-700">{errore}</p>}
        <button type="button" onClick={() => setShowImport(true)} className="rounded-lg px-4 py-2 text-sm font-medium text-white hover:opacity-90" style={{ backgroundColor: color }}>Importa da Excel</button>
        {modale}
      </div>
    )
  }

  const righe = griglia ? strutturaTabella(griglia) : []
  const totaleGap = griglia ? gapTotale(griglia) : null

  return (
    <div className="space-y-4">
      <div className="lpw-card p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <h3 className="lpw-section-title flex-1 min-w-[12rem]">Maturity Grid · {pillar.sigla}{griglia ? ` — ${griglia.titolo}` : ''}</h3>
          <label className="flex items-center gap-2 text-sm text-gray-600">
            Anno
            <select value={anno ?? ''} onChange={event => cambiaAnno(event.target.value)} className="rounded-lg border bg-white px-3 py-1.5 text-sm font-medium">
              {anni.map(voce => <option key={voce.anno} value={voce.anno}>{voce.anno}</option>)}
            </select>
          </label>
          {editMode && <button type="button" onClick={avviaImport} className={buttonClass}>Importa da Excel</button>}
          {editMode && <button type="button" onClick={nuovoAnno} className={buttonClass}>Nuovo anno</button>}
          {editMode && isAdmin && griglia && (
            <button type="button" onClick={eliminaAnno} className="rounded-lg border border-red-300 bg-white px-3 py-1.5 text-sm text-red-700 hover:bg-red-50">Elimina anno</button>
          )}
          <button
            type="button"
            aria-pressed={editMode}
            onClick={editMode ? finisciModifica : () => setEditMode(true)}
            className={`rounded-lg border px-3 py-1.5 text-sm ${editMode ? 'border-primary bg-primary text-white' : 'border-warm-border bg-white text-gray-700 hover:bg-gray-50'}`}
          >
            {editMode ? 'Fine modifica' : 'Modifica'}
          </button>
        </div>
        {avviso && <p role="status" className="text-sm text-green-800">{avviso}</p>}
        {errore && <p role="alert" className="text-sm text-red-700">{errore}</p>}
        {griglia && (
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t pt-3 text-sm text-gray-600">
            <span>Precedente: <strong className="text-gray-800">{origineSerie(griglia)}</strong>{formatData(griglia.date?.precedente) ? ` · ${formatData(griglia.date.precedente)}` : ''}</span>
            <label className="flex items-center gap-2">
              Self-assessment
              {editMode
                ? <input type="date" aria-label="Data Self-assessment" value={griglia.date?.self || ''} onChange={event => cambiaData('self', event.target.value)} className="rounded-md border px-2 py-1 text-sm" />
                : <strong className="text-gray-800">{formatData(griglia.date?.self) || '—'}</strong>}
            </label>
            <label className="flex items-center gap-2">
              Audit
              {editMode
                ? <input type="date" aria-label="Data Audit" value={griglia.date?.audit || ''} onChange={event => cambiaData('audit', event.target.value)} className="rounded-md border px-2 py-1 text-sm" />
                : <strong className="text-gray-800">{formatData(griglia.date?.audit) || '—'}</strong>}
            </label>
            <span>Compilati: Self <strong className="text-gray-800">{conteggio(griglia, 'self')}/{griglia.criteri.length}</strong> · Audit <strong className="text-gray-800">{conteggio(griglia, 'audit')}/{griglia.criteri.length}</strong></span>
            <span role="status" className="ml-auto text-xs text-gray-500">{stato}</span>
          </div>
        )}
      </div>

      {!griglia && !errore && <div className="lpw-card p-12 text-center text-gray-400">Caricamento griglia {anno}...</div>}

      {griglia && (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_21rem]">
          <div className="lpw-card min-w-0 p-3 space-y-2">
            <div className="flex gap-2 text-xs">
              <button type="button" onClick={() => impostaTutti(true)} className="rounded border bg-white px-2 py-1 text-gray-600 hover:border-primary hover:text-primary">Apri tutti i livelli</button>
              <button type="button" onClick={() => impostaTutti(false)} className="rounded border bg-white px-2 py-1 text-gray-600 hover:border-primary hover:text-primary">Chiudi tutti</button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] border-collapse text-sm" aria-label={`Maturity Grid ${anno}`}>
                <thead className="bg-stone-50 text-xs uppercase text-gray-500">
                  <tr>
                    <th scope="col" className="px-3 py-2 text-left">Criterio</th>
                    <th scope="col" className="px-2 py-2 text-center">Obiettivo</th>
                    <th scope="col" className="px-2 py-2 text-center">Precedente</th>
                    <th scope="col" className="px-2 py-2 text-center">Self</th>
                    <th scope="col" className="px-2 py-2 text-center">Audit</th>
                    <th scope="col" className="px-2 py-2 text-center">GAP</th>
                  </tr>
                </thead>
                <tbody>
                  {righe.map(riga => {
                    if (riga.tipo === 'sezione') {
                      const id = riga.sezione.id
                      return (
                        <tr key={`sez-${id}`} className="bg-primary text-white">
                          <th scope="row" className="px-3 py-2 text-left font-semibold">{riga.sezione.label} · peso {Math.round(riga.sezione.peso * 100)}%</th>
                          {['atteso', 'precedente', 'self', 'audit'].map(campo => <td key={campo} className="px-2 py-2 text-center font-semibold tabular-nums">{formatMedia(mediaSezione(griglia, id, campo))}</td>)}
                          <td />
                        </tr>
                      )
                    }
                    if (riga.tipo === 'step') {
                      return (
                        <tr key={`step-${riga.asse.id}`} className="bg-stone-100">
                          <th scope="row" colSpan={6} className="px-3 py-1.5 text-left text-xs font-semibold text-gray-700">{riga.asse.descrizione || riga.asse.label}</th>
                        </tr>
                      )
                    }
                    const criterio = riga.criterio
                    const aperto = Boolean(aperti[criterio.id])
                    const gap = gapCriterio(criterio)
                    const gapPrec = criterio.precedente === null || criterio.atteso === null ? null : criterio.precedente - criterio.atteso
                    return [
                      <tr key={criterio.id} className="border-t hover:bg-amber-50/40">
                        <td className="px-3 py-1.5 text-left">
                          <button type="button" aria-expanded={aperto} onClick={() => alterna(criterio.id)} className="flex items-start gap-1 text-left hover:text-primary">
                            {aperto ? <ChevronDown size={14} className="mt-0.5 shrink-0" /> : <ChevronRight size={14} className="mt-0.5 shrink-0" />}
                            <span className="break-words">{criterio.titolo}</span>
                          </button>
                        </td>
                        <td className="px-2 py-1.5 text-center">{editMode ? <Scelta etichetta={`Obiettivo: ${criterio.titolo}`} valore={criterio.atteso} onChange={valore => cambia(criterio.id, { atteso: valore })} /> : <Valore valore={criterio.atteso} />}</td>
                        <td className="px-2 py-1.5 text-center"><Valore valore={criterio.precedente} classe={classeGap(gapPrec)} /></td>
                        <td className="px-2 py-1.5 text-center">{editMode ? <Scelta etichetta={`Self: ${criterio.titolo}`} valore={criterio.self} onChange={valore => cambia(criterio.id, { self: valore })} /> : <Valore valore={criterio.self} />}</td>
                        <td className="px-2 py-1.5 text-center">{editMode ? <Scelta etichetta={`Audit: ${criterio.titolo}`} valore={criterio.audit} onChange={valore => cambia(criterio.id, { audit: valore })} /> : <Valore valore={criterio.audit} />}</td>
                        <td className="px-2 py-1.5 text-center"><Valore valore={formatGap(gap) === '—' ? null : formatGap(gap)} classe={classeGap(gap)} /></td>
                      </tr>,
                      aperto && (
                        <tr key={`${criterio.id}-liv`} className="bg-[#fffdf9]">
                          <td colSpan={6} className="p-2">
                            <div className="grid grid-cols-1 gap-2 text-left text-xs md:grid-cols-5">
                              {LIVELLI.map(livello => {
                                const etichette = [['atteso', 'Obiettivo'], ['precedente', 'Prec.'], ['self', 'Self'], ['audit', 'Audit']].filter(([campo]) => criterio[campo] === livello)
                                const testo = criterio.livelli[livello]
                                return (
                                  <div key={livello} data-livello={livello} className={`rounded-lg border p-2 ${criterio.atteso === livello ? 'border-[#c9a227] ring-1 ring-[#c9a227]' : 'border-warm-border'} ${testo ? '' : 'opacity-60'}`}>
                                    <div className="mb-1 flex flex-wrap items-center gap-1">
                                      <strong>Livello {livello}</strong>
                                      {etichette.map(([campo, nome]) => <span key={campo} className="rounded-full bg-stone-200 px-1.5 text-[10px] font-bold text-stone-700">{nome}</span>)}
                                    </div>
                                    <p className="whitespace-pre-wrap leading-snug">{testo || '(livello non descritto)'}</p>
                                    {editMode && (
                                      <div className="mt-2 flex gap-1">
                                        {['self', 'audit'].map(campo => (
                                          <button
                                            key={campo}
                                            type="button"
                                            aria-pressed={criterio[campo] === livello}
                                            aria-label={`Imposta ${campo === 'self' ? 'Self' : 'Audit'} a livello ${livello}: ${criterio.titolo}`}
                                            onClick={() => cambia(criterio.id, { [campo]: criterio[campo] === livello ? null : livello })}
                                            className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${criterio[campo] === livello ? 'border-primary bg-primary text-white' : 'bg-white text-gray-600 hover:border-primary'}`}
                                          >
                                            {campo === 'self' ? 'Self' : 'Audit'}
                                          </button>
                                        ))}
                                      </div>
                                    )}
                                  </div>
                                )
                              })}
                            </div>
                            <div className="mt-2 text-left">
                              <label className="block text-xs font-bold uppercase text-gray-500" htmlFor={`mg-nota-${criterio.id}`}>Commento</label>
                              {editMode
                                ? <textarea id={`mg-nota-${criterio.id}`} rows={2} maxLength={2000} value={criterio.commento || ''} onChange={event => cambia(criterio.id, { commento: event.target.value })} className="mt-1 w-full rounded-lg border px-3 py-2 text-sm" />
                                : <p id={`mg-nota-${criterio.id}`} className="mt-1 whitespace-pre-wrap text-sm text-gray-700">{criterio.commento || '—'}</p>}
                            </div>
                          </td>
                        </tr>
                      ),
                    ]
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <aside className="min-w-0 space-y-4 xl:sticky xl:top-3 xl:self-start">
            <div className="lpw-card p-3">
              <h4 className="mb-2 text-sm font-bold">Punteggio</h4>
              <div className="overflow-x-auto">
                <table className="w-full text-[11px]" aria-label="Punteggio per gruppo">
                  <thead className="text-gray-500">
                    <tr>
                      <th scope="col" className="py-1 text-left">Gruppo</th>
                      <th scope="col" className="py-1 pl-2 text-right">Peso</th>
                      <th scope="col" className="py-1 pl-2 text-right">Obiett.</th>
                      <th scope="col" className="py-1 pl-2 text-right">Prec.</th>
                      <th scope="col" className="py-1 pl-2 text-right">Self</th>
                      <th scope="col" className="py-1 pl-2 text-right">Audit</th>
                    </tr>
                  </thead>
                  <tbody>
                    {griglia.sezioni.map(sezione => (
                      <tr key={sezione.id} className="border-t">
                        <th scope="row" className="py-1 pr-1 text-left font-normal">{sezione.label}</th>
                        <td className="py-1 pl-2 text-right tabular-nums">{Math.round(sezione.peso * 100)}%</td>
                        {['atteso', 'precedente', 'self', 'audit'].map(campo => <td key={campo} className="py-1 pl-2 text-right tabular-nums">{formatPct(punteggioSezione(griglia, sezione.id, campo))}</td>)}
                      </tr>
                    ))}
                    <tr className="border-t-2 bg-stone-50 font-bold">
                      <th scope="row" className="py-1 text-left">Totale</th>
                      <td className="py-1 pl-2 text-right">100%</td>
                      {['atteso', 'precedente', 'self', 'audit'].map(campo => <td key={campo} className="py-1 pl-2 text-right tabular-nums">{formatPct(punteggioTotale(griglia, campo))}</td>)}
                    </tr>
                  </tbody>
                </table>
              </div>
              <p className="mt-2 text-xs text-gray-600">
                GAP vs obiettivo{totaleGap ? ` (${totaleGap.etichetta})` : ''}:{' '}
                <span data-gap-totale className={`rounded px-1.5 py-0.5 font-bold ${COLORI_GAP[classeGapTotale(totaleGap ? totaleGap.valore : null)]}`}>
                  {totaleGap ? `${(totaleGap.valore * 100).toFixed(1).replace('.', ',')} pt` : '—'}
                </span>
              </p>
              <div className="mt-2 flex flex-wrap gap-1 text-[10px] font-bold">
                <span className={`rounded px-1.5 py-0.5 ${COLORI_GAP.rosso}`}>GAP &lt; -1</span>
                <span className={`rounded px-1.5 py-0.5 ${COLORI_GAP.giallo}`}>-1 ≤ GAP &lt; 0</span>
                <span className={`rounded px-1.5 py-0.5 ${COLORI_GAP.verde}`}>GAP = 0</span>
                <span className={`rounded px-1.5 py-0.5 ${COLORI_GAP.azzurro}`}>GAP &gt; 0</span>
              </div>
            </div>
            <div className="lpw-card p-3">
              <h4 className="mb-1 text-sm font-bold">Radar del pilastro</h4>
              <MaturityRadar
                assi={griglia.assi}
                serie={SERIE_GRAFICO.map(voce => ({ ...voce, valori: griglia.assi.map(asse => mediaAsse(griglia, asse.id, voce.chiave)) }))}
              />
              <ul className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-gray-600">
                {SERIE_GRAFICO.map(voce => {
                  const completa = griglia.assi.every(asse => mediaAsse(griglia, asse.id, voce.chiave) !== null)
                  return (
                    <li key={voce.chiave} className="flex items-center gap-1">
                      <span className="inline-block h-2 w-3 rounded-sm" style={{ backgroundColor: voce.colore, opacity: completa ? 1 : 0.3 }} />
                      {voce.etichetta}{completa ? '' : ' (da compilare)'}
                    </li>
                  )
                })}
              </ul>
              <p className="mt-1 text-[11px] text-gray-400">Cerchio esterno = livello 4. Il radar mostra una serie solo quando è compilata per intero.</p>
            </div>
          </aside>
        </div>
      )}
      {modale}
    </div>
  )
}
