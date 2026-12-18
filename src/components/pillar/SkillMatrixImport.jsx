import { useEffect, useRef, useState } from 'react'
import { Upload, X } from 'lucide-react'
import api from '../../services/api'
import UserPicker from '../UserPicker'
import {
  annoDaNomeFile,
  annoValido,
  competenzeEscluseIniziali,
  contaCelle,
  costruisciPayload,
  messaggioErrore,
  raggruppaCompetenze,
  riepilogoSelezione,
  selezioniIniziali,
  testoEsito,
} from './skillMatrixImportUtils'

export default function SkillMatrixImport({ pillar, color, anno, onClose, onDone }) {
  const [file, setFile] = useState(null)
  const [pilastri, setPilastri] = useState([])
  const [pilastroId, setPilastroId] = useState(pillar._id)
  const [foglio, setFoglio] = useState('')
  const [annoTesto, setAnnoTesto] = useState(String(anno))
  const [analisi, setAnalisi] = useState(null)
  const [caricamento, setCaricamento] = useState(false)
  const [errore, setErrore] = useState('')
  const [selezioni, setSelezioni] = useState([])
  const [escluse, setEscluse] = useState([])
  const [modifica, setModifica] = useState([])
  const [importando, setImportando] = useState(false)
  const [erroreImport, setErroreImport] = useState('')
  const contatore = useRef(0)
  const inputFile = useRef(null)

  useEffect(() => {
    let attivo = true
    api.get('/pillars/?attivo=true')
      .then(res => { if (attivo) setPilastri(Array.isArray(res.data) ? res.data : []) })
      .catch(() => {})
    return () => { attivo = false }
  }, [])

  useEffect(() => {
    function tasto(evento) {
      if (evento.key === 'Escape' && !importando) onClose()
    }
    document.addEventListener('keydown', tasto)
    return () => document.removeEventListener('keydown', tasto)
  }, [importando, onClose])

  useEffect(() => {
    contatore.current += 1
    const numero = contatore.current
    if (!file || !annoValido(annoTesto)) {
      setCaricamento(false)
      return undefined
    }
    setCaricamento(true)
    setErrore('')
    const timer = setTimeout(async () => {
      try {
        const modulo = new FormData()
        modulo.append('file', file)
        modulo.append('anno', String(annoTesto).trim())
        if (foglio) modulo.append('foglio', foglio)
        const res = await api.post(`/pillars/${pilastroId}/skill-matrix/import/analyze`, modulo, { headers: { 'Content-Type': 'multipart/form-data' } })
        if (contatore.current !== numero) return
        setAnalisi(res.data)
        setSelezioni(selezioniIniziali(res.data))
        setEscluse(competenzeEscluseIniziali(res.data))
        setModifica([])
        setErroreImport('')
      } catch (err) {
        if (contatore.current !== numero) return
        setAnalisi(null)
        setErrore(messaggioErrore(err, 'Impossibile leggere il file. Riprova.'))
      } finally {
        if (contatore.current === numero) setCaricamento(false)
      }
    }, 300)
    return () => clearTimeout(timer)
  }, [file, pilastroId, foglio, annoTesto])

  function prendiFile(scelto) {
    if (!scelto) return
    const dalNome = annoDaNomeFile(scelto.name)
    if (dalNome) setAnnoTesto(String(dalNome))
    setFoglio('')
    setAnalisi(null)
    setErrore('')
    setErroreImport('')
    setFile(scelto)
  }

  function sceltaFile(evento) {
    const scelto = evento.target.files && evento.target.files[0]
    evento.target.value = ''
    prendiFile(scelto)
  }

  function rilascio(evento) {
    evento.preventDefault()
    prendiFile(evento.dataTransfer && evento.dataTransfer.files ? evento.dataTransfer.files[0] : null)
  }

  function cambiaPilastro(valore) {
    setPilastroId(valore)
    setFoglio('')
  }

  function impostaScelta(indice, patch) {
    setSelezioni(corrente => corrente.map((voce, posizione) => (posizione === indice ? { ...voce, ...patch } : voce)))
  }

  function scegliUtente(indice, utente) {
    const membro = analisi.membri[indice]
    impostaScelta(indice, { utente: { id: utente.id, name: utente.name }, inclusa: membro.n_valori > 0 && !membro.duplicato })
    setModifica(corrente => corrente.filter(voce => voce !== indice))
  }

  function selezionaTutti(valore) {
    setSelezioni(corrente => corrente.map((voce, indice) => {
      const membro = analisi.membri[indice]
      return { ...voce, inclusa: valore && Boolean(voce.utente) && membro.n_valori > 0 && !membro.duplicato }
    }))
  }

  function commutaCompetenza(colonna) {
    setEscluse(corrente => (corrente.includes(colonna) ? corrente.filter(voce => voce !== colonna) : [...corrente, colonna]))
  }

  function commutaCategoria(gruppo, valore) {
    const colonne = gruppo.voci.filter(voce => !voce.duplicata).map(voce => voce.col)
    setEscluse(corrente => (valore ? corrente.filter(voce => !colonne.includes(voce)) : [...new Set([...corrente, ...colonne])]))
  }

  const annoNumero = annoValido(annoTesto) ? Number(String(annoTesto).trim()) : null
  const aggiornata = Boolean(analisi && analisi.pilastro && analisi.pilastro._id === pilastroId && annoNumero !== null && analisi.anno === annoNumero)
  const riepilogo = analisi && aggiornata ? riepilogoSelezione(analisi, selezioni, escluse) : null
  const elencoPilastri = pilastri.some(voce => voce._id === pillar._id) ? pilastri : [pillar, ...pilastri]
  const matrice = analisi ? analisi.matrice : null

  async function importa() {
    if (!analisi || !aggiornata || importando) return
    const costruito = costruisciPayload(analisi, selezioni, escluse)
    if (costruito.errore) {
      setErroreImport(costruito.errore)
      return
    }
    setImportando(true)
    setErroreImport('')
    try {
      const res = await api.post(`/pillars/${pilastroId}/skill-matrix/${annoNumero}/import`, costruito.payload)
      onDone({ messaggio: testoEsito(res.data, analisi.pilastro.sigla, annoNumero), pillarId: pilastroId, anno: annoNumero })
    } catch (err) {
      setErroreImport(messaggioErrore(err, 'Importazione non riuscita. Riprova.'))
      setImportando(false)
    }
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div role="dialog" aria-modal="true" aria-label="Importa Skill Matrix da Excel" className="bg-white rounded-xl shadow-xl w-full max-w-5xl max-h-[92vh] overflow-y-auto">
        <div className="px-5 py-3 border-b flex justify-between items-center sticky top-0 z-20" style={{ backgroundColor: color, color: 'white' }}>
          <h3 className="font-bold">Importa Skill Matrix da Excel — {pillar.sigla}</h3>
          <button type="button" onClick={onClose} disabled={importando} aria-label="Chiudi" className="hover:bg-white hover:bg-opacity-20 p-1 rounded disabled:opacity-50">
            <X size={18} />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {!file ? (
            <div
              onDragOver={evento => evento.preventDefault()}
              onDrop={rilascio}
              className="border-2 border-dashed rounded-xl p-10 text-center space-y-3"
              style={{ borderColor: color }}
            >
              <Upload size={32} className="mx-auto text-gray-400" />
              <button type="button" onClick={() => inputFile.current && inputFile.current.click()} className="px-4 py-2 rounded-lg text-white text-sm font-medium hover:opacity-90" style={{ backgroundColor: color }}>
                Scegli il file Excel
              </button>
              <p className="text-xs text-gray-500">oppure trascinalo qui (.xlsx o .xlsm)</p>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-gray-50 px-3 py-2 text-sm">
              <span className="font-medium break-all">{file.name}</span>
              <button type="button" onClick={() => inputFile.current && inputFile.current.click()} disabled={importando} className="text-xs px-3 py-1 border rounded-lg bg-white hover:bg-gray-50 disabled:opacity-50">
                Cambia file
              </button>
            </div>
          )}
          <input ref={inputFile} type="file" accept=".xlsx,.xlsm" onChange={sceltaFile} aria-label="File Excel della Skill Matrix" className="sr-only" />

          {file && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <label className="block text-xs font-medium text-gray-600">
                Pilastro di destinazione
                <select value={pilastroId} onChange={evento => cambiaPilastro(evento.target.value)} disabled={importando} className="mt-1 w-full border rounded-lg px-3 py-2 text-sm font-normal text-gray-900">
                  {elencoPilastri.map(voce => <option key={voce._id} value={voce._id}>{voce.sigla} · {voce.label}</option>)}
                </select>
              </label>
              <label className="block text-xs font-medium text-gray-600">
                Foglio del file
                <select value={analisi ? analisi.foglio : foglio} onChange={evento => setFoglio(evento.target.value)} disabled={!analisi || importando} className="mt-1 w-full border rounded-lg px-3 py-2 text-sm font-normal text-gray-900">
                  {!analisi && <option value="">...</option>}
                  {analisi && analisi.fogli.map(voce => (
                    <option key={voce.nome} value={voce.nome}>{voce.nome} — {voce.persone} {voce.persone === 1 ? 'persona' : 'persone'}{voce.suggerito ? ' (consigliato)' : ''}{voce.nascosto ? ' [nascosto]' : ''}</option>
                  ))}
                </select>
              </label>
              <label className="block text-xs font-medium text-gray-600">
                Anno
                <input type="number" value={annoTesto} onChange={evento => setAnnoTesto(evento.target.value)} disabled={importando} min={2000} max={2100} aria-invalid={!annoValido(annoTesto)} className="mt-1 w-full border rounded-lg px-3 py-2 text-sm font-normal text-gray-900" />
                {!annoValido(annoTesto) && <span role="alert" className="mt-1 block text-red-700">Anno non valido (per esempio 2026).</span>}
              </label>
            </div>
          )}

          {caricamento && <p role="status" className="text-sm text-gray-600">Leggo il file...</p>}
          {errore && <p role="alert" className="text-sm text-red-700">{errore}</p>}

          {analisi && matrice && (
            <div className={caricamento ? 'space-y-4 opacity-60' : 'space-y-4'}>
              {!matrice.esiste && (
                <p className="rounded-lg bg-blue-50 border-l-4 border-blue-400 p-3 text-sm text-blue-800">
                  La matrice {analisi.anno} di {analisi.pilastro.sigla} non esiste: verrà creata.
                  {matrice.anni_precedenti.length > 0 && ` Esiste la matrice ${matrice.anni_precedenti[0]}, ma lo Starting verrà preso dal file e non ereditato.`}
                </p>
              )}
              {matrice.esiste && (
                <p className="rounded-lg bg-blue-50 border-l-4 border-blue-400 p-3 text-sm text-blue-800">
                  {matrice.membri_ids.length === 0
                    ? `La matrice ${analisi.anno} di ${analisi.pilastro.sigla} è vuota: verrà riempita con i membri che scegli.`
                    : `La matrice ${analisi.anno} di ${analisi.pilastro.sigla} ha già ${matrice.membri_ids.length} ${matrice.membri_ids.length === 1 ? 'membro' : 'membri'}: quelli che scegli vengono aggiornati, gli altri non vengono toccati.`}
                  {matrice.starting_locked && ` Lo Starting non verrà importato: è ereditato dal ${matrice.inherited_from || 'anno precedente'}.`}
                </p>
              )}
              {analisi.avvisi.length > 0 && (
                <ul className="list-disc rounded-lg border border-amber-300 bg-amber-50 py-2 pl-7 pr-3 text-xs text-amber-900">
                  {analisi.avvisi.map(avviso => <li key={avviso}>{avviso}</li>)}
                </ul>
              )}

              <details className="rounded-lg border">
                <summary className="cursor-pointer px-3 py-2 text-sm font-medium">
                  Competenze: {analisi.competenze.filter(voce => !escluse.includes(voce.col) && !voce.duplicata).length} da importare
                  {riepilogo ? ` (${riepilogo.nuoveCompetenze} nuove, ${riepilogo.competenze - riepilogo.nuoveCompetenze} già presenti)` : ''}
                </summary>
                <div className="space-y-3 border-t p-3">
                  {raggruppaCompetenze(analisi).map(gruppo => {
                    const attive = gruppo.voci.filter(voce => !voce.duplicata)
                    const tutte = attive.length > 0 && attive.every(voce => !escluse.includes(voce.col))
                    return (
                      <div key={gruppo.id}>
                        <label className="flex items-center gap-2 text-xs font-bold uppercase text-gray-600">
                          <input type="checkbox" checked={tutte} onChange={evento => commutaCategoria(gruppo, evento.target.checked)} aria-label={`Tutte le competenze: ${gruppo.label}`} />
                          {gruppo.label}
                        </label>
                        <ul className="mt-1 grid grid-cols-1 gap-x-4 gap-y-0.5 md:grid-cols-2">
                          {gruppo.voci.map(voce => (
                            <li key={voce.col}>
                              <label className={`flex items-start gap-2 text-xs ${voce.duplicata ? 'text-gray-400' : ''}`}>
                                <input type="checkbox" checked={!escluse.includes(voce.col) && !voce.duplicata} disabled={voce.duplicata} onChange={() => commutaCompetenza(voce.col)} aria-label={`Competenza ${voce.codice} ${voce.label}`} className="mt-0.5" />
                                <span>
                                  <span className="font-mono text-gray-500">{voce.codice}</span> {voce.label}
                                  {voce.esistente_id && <span className="ml-1 text-gray-400">(già presente)</span>}
                                  {voce.nascosta && <span className="ml-1 text-amber-700">(nascosta nel file)</span>}
                                  {voce.duplicata && <span className="ml-1">(ripetuta nel file)</span>}
                                </span>
                              </label>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )
                  })}
                  <p className="text-xs text-gray-500">Ignorate: {analisi.ignorate.medie} colonne di media e {analisi.ignorate.vuote} senza nome.</p>
                </div>
              </details>

              <div className="rounded-lg border overflow-x-auto">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b bg-gray-50 px-3 py-2">
                  <span className="text-sm font-medium">Membri trovati: {analisi.membri.length}</span>
                  <span className="flex gap-2">
                    <button type="button" onClick={() => selezionaTutti(true)} className="text-xs px-3 py-1 border rounded-lg bg-white hover:bg-gray-50">Seleziona tutti</button>
                    <button type="button" onClick={() => selezionaTutti(false)} className="text-xs px-3 py-1 border rounded-lg bg-white hover:bg-gray-50">Nessuno</button>
                  </span>
                </div>
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-xs text-gray-500 border-b">
                      <th className="px-3 py-2 w-10"><span className="sr-only">Importa</span></th>
                      <th className="px-3 py-2">Nome nel file</th>
                      <th className="px-3 py-2">Utente di LPW</th>
                      <th className="px-3 py-2">Valori</th>
                    </tr>
                  </thead>
                  <tbody>
                    {analisi.membri.map((membro, indice) => {
                      const scelta = selezioni[indice] || { inclusa: false, utente: null }
                      const modificando = modifica.includes(indice)
                      const conteggio = contaCelle(analisi, membro, scelta.utente, escluse)
                      const giaPresente = Boolean(scelta.utente && matrice.membri_ids.includes(scelta.utente.id))
                      return (
                        <tr key={`${membro.riga}-${indice}`} className={`border-b align-top ${scelta.inclusa ? '' : 'text-gray-500'}`}>
                          <td className="px-3 py-2">
                            <input
                              type="checkbox"
                              checked={scelta.inclusa}
                              disabled={!scelta.utente || membro.n_valori === 0}
                              onChange={evento => impostaScelta(indice, { inclusa: evento.target.checked })}
                              aria-label={`Importa ${membro.nome}`}
                              title={!scelta.utente ? 'Scegli prima l’utente di LPW' : membro.n_valori === 0 ? 'Nessun valore da importare' : ''}
                            />
                          </td>
                          <td className="px-3 py-2">
                            <div className="font-medium">{membro.nome}</div>
                            <div className="flex flex-wrap gap-1 mt-0.5">
                              {membro.nascosto && <span className="rounded bg-gray-100 px-1.5 text-[10px] text-gray-600">riga nascosta nel file</span>}
                              {membro.duplicato && <span className="rounded bg-amber-100 px-1.5 text-[10px] text-amber-800">nome ripetuto</span>}
                              {membro.n_valori === 0 && <span className="rounded bg-gray-100 px-1.5 text-[10px] text-gray-600">nessun valore</span>}
                              {giaPresente && <span className="rounded bg-blue-100 px-1.5 text-[10px] text-blue-800">già nella matrice</span>}
                            </div>
                            {membro.avvisi.filter(avviso => avviso.startsWith('valori non validi')).map(avviso => <div key={avviso} className="text-[11px] text-amber-700">{avviso}</div>)}
                          </td>
                          <td className="px-3 py-2 min-w-[220px]">
                            {scelta.utente && !modificando ? (
                              <div className="flex flex-wrap items-center gap-2">
                                <span>{scelta.utente.name}</span>
                                {membro.qualita === 'parziale' && membro.utente && scelta.utente.id === membro.utente.id && <span className="rounded bg-amber-100 px-1.5 text-[10px] text-amber-800">abbinamento da verificare</span>}
                                <button type="button" onClick={() => setModifica(corrente => [...corrente, indice])} aria-label={`Cambia utente per ${membro.nome}`} className="text-xs text-blue-700 hover:underline">Cambia</button>
                              </div>
                            ) : (
                              <div className="space-y-1">
                                {!scelta.utente && membro.candidati.length > 0 && !modificando && (
                                  <select
                                    aria-label={`Scegli l'utente per ${membro.nome}`}
                                    value=""
                                    onChange={evento => {
                                      const trovato = membro.candidati.find(voce => voce.id === evento.target.value)
                                      if (trovato) scegliUtente(indice, trovato)
                                    }}
                                    className="w-full border rounded-lg px-2 py-1.5 text-sm"
                                  >
                                    <option value="">Più utenti con questo nome: scegline uno</option>
                                    {membro.candidati.map(voce => <option key={voce.id} value={voce.id}>{voce.name}</option>)}
                                  </select>
                                )}
                                <UserPicker value={null} onChange={selezionato => selezionato && scegliUtente(indice, selezionato)} mode="single" placeholder="Cerca utente..." />
                                {modificando && (
                                  <button type="button" onClick={() => setModifica(corrente => corrente.filter(voce => voce !== indice))} className="text-xs text-gray-600 hover:underline">Annulla</button>
                                )}
                              </div>
                            )}
                          </td>
                          <td className="px-3 py-2 whitespace-nowrap">
                            <div>{membro.n_valori} {membro.n_valori === 1 ? 'valore' : 'valori'}</div>
                            {matrice.esiste && scelta.utente && conteggio.diverse > 0 && <div className="text-[11px] text-amber-700">{conteggio.diverse} {conteggio.diverse === 1 ? 'diverso' : 'diversi'} da quelli in matrice</div>}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>

              {riepilogo && (
                <div className="space-y-2" aria-live="polite">
                  <p className="text-sm">
                    <strong>{riepilogo.membri}</strong> {riepilogo.membri === 1 ? 'membro' : 'membri'} · <strong>{riepilogo.competenze}</strong> competenze ({riepilogo.nuoveCompetenze} nuove) · celle: {riepilogo.nuove} nuove, {riepilogo.diverse} da sovrascrivere, {riepilogo.uguali} uguali
                  </p>
                  {riepilogo.diverse > 0 && (
                    <p className="rounded-lg bg-amber-50 border-l-4 border-amber-400 p-3 text-sm text-amber-900">
                      {riepilogo.diverse} {riepilogo.diverse === 1 ? 'cella già compilata verrà sovrascritta' : 'celle già compilate verranno sovrascritte'} con i valori del file. Le note delle celle restano.
                    </p>
                  )}
                </div>
              )}
            </div>
          )}

          {erroreImport && <p role="alert" className="text-sm text-red-700">{erroreImport}</p>}

          <div className="flex justify-end gap-2 border-t pt-4">
            <button type="button" onClick={onClose} disabled={importando} className="px-4 py-2 border rounded-lg text-sm disabled:opacity-50">Annulla</button>
            <button
              type="button"
              onClick={importa}
              disabled={importando || caricamento || !aggiornata || !riepilogo || riepilogo.membri === 0}
              className="px-5 py-2 rounded-lg text-sm text-white font-medium disabled:opacity-50"
              style={{ backgroundColor: color }}
            >
              {importando ? 'Importo...' : riepilogo && riepilogo.membri > 0 ? `Importa ${riepilogo.membri} ${riepilogo.membri === 1 ? 'membro' : 'membri'}` : 'Importa'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
