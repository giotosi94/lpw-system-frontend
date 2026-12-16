import { useEffect, useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import api from '../../services/api'

const MIN_ANSWERS = 3
const MAX_ANSWERS = 4

function padAnswers(list) {
  const base = Array.isArray(list) ? list.map(item => String(item ?? '')) : []
  while (base.length < MIN_ANSWERS) base.push('')
  return base
}

function buildPayload(domande) {
  const result = []
  for (let position = 0; position < domande.length; position += 1) {
    const domanda = domande[position]
    const testo = String(domanda.testo || '').trim()
    const filled = domanda.risposte
      .map((text, index) => ({ text: String(text || '').trim(), index }))
      .filter(item => item.text)
    if (!testo && filled.length === 0) continue
    if (!testo || filled.length < 2) {
      return { error: `Domanda ${position + 1}: servono il testo e almeno 2 risposte.` }
    }
    const corretta = filled.findIndex(item => item.index === domanda.corretta)
    if (corretta < 0) {
      return { error: `Domanda ${position + 1}: la risposta corretta è vuota, scegline un'altra.` }
    }
    result.push({ testo, risposte: filled.map(item => item.text), corretta })
  }
  return { domande: result }
}

export default function QuizEditor({ documentoId, onSaved }) {
  const [domande, setDomande] = useState([])
  const [soglia, setSoglia] = useState(80)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const [hadQuestions, setHadQuestions] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setLoadError('')
    setError('')
    api.get(`/opl-letture/${documentoId}/quiz/completo`)
      .then(response => {
        if (cancelled) return
        const loaded = (response.data?.domande || []).map(domanda => ({
          testo: domanda.testo || '',
          risposte: padAnswers(domanda.risposte),
          corretta: Number.isInteger(domanda.corretta) ? domanda.corretta : 0,
        }))
        setDomande(loaded)
        setHadQuestions(loaded.length > 0)
        setSoglia(response.data?.soglia || 80)
      })
      .catch(err => {
        if (cancelled) return
        setLoadError(typeof err.response?.data?.detail === 'string' ? err.response.data.detail : 'Impossibile caricare le domande.')
      })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [documentoId, reloadKey])

  const aggiorna = (index, patch) => setDomande(current => current.map((domanda, i) => (i === index ? { ...domanda, ...patch } : domanda)))

  const aggiornaRisposta = (index, choice, value) => setDomande(current => current.map((domanda, i) => (
    i === index ? { ...domanda, risposte: domanda.risposte.map((risposta, c) => (c === choice ? value : risposta)) } : domanda
  )))

  const salva = async () => {
    setError('')
    const sogliaNum = Number(soglia)
    if (!Number.isFinite(sogliaNum) || sogliaNum < 1 || sogliaNum > 100) {
      setError('La soglia deve essere tra 1 e 100.')
      return
    }
    const built = buildPayload(domande)
    if (built.error) {
      setError(built.error)
      return
    }
    if (built.domande.length === 0 && hadQuestions && !window.confirm('Salvando senza domande il test verrà rimosso. Continuare?')) return
    setSaving(true)
    try {
      await api.put(`/opl-letture/${documentoId}/quiz`, { soglia: Math.round(sogliaNum), domande: built.domande })
      setHadQuestions(built.domande.length > 0)
      onSaved?.()
    } catch (err) {
      setError('Errore salvataggio test: ' + (err.response?.data?.detail || err.message))
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <p className="text-sm text-gray-400">Caricamento test...</p>

  if (loadError) {
    return (
      <div role="alert" className="space-y-2 text-sm text-red-700">
        <p>{loadError}</p>
        <button type="button" onClick={() => setReloadKey(value => value + 1)} className="rounded-lg border border-red-300 px-3 py-1.5 hover:bg-red-50">Riprova</button>
      </div>
    )
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-xs text-gray-500">Il test vale per le prossime letture: chi ha già confermato non deve ripeterlo.</p>
        <label className="text-xs text-gray-600 flex items-center gap-1">
          Soglia
          <input type="number" min="1" max="100" value={soglia} onChange={event => setSoglia(event.target.value)} className="w-16 border rounded px-2 py-1" />%
        </label>
      </div>
      {domande.map((domanda, index) => (
        <div key={index} className="border rounded-lg p-3 space-y-2 bg-white">
          <div className="flex gap-2">
            <input
              value={domanda.testo}
              onChange={event => aggiorna(index, { testo: event.target.value })}
              placeholder={`Domanda ${index + 1}`}
              className="flex-1 border rounded px-2 py-1.5 text-sm"
            />
            <button type="button" aria-label="Elimina domanda" onClick={() => setDomande(current => current.filter((_, i) => i !== index))} className="p-1.5 text-red-600 hover:bg-red-50 rounded"><Trash2 size={15} /></button>
          </div>
          {domanda.risposte.map((risposta, choice) => (
            <label key={choice} className="flex items-center gap-2 text-sm">
              <input type="radio" name={`quiz-${documentoId}-${index}`} checked={domanda.corretta === choice} onChange={() => aggiorna(index, { corretta: choice })} title="Risposta corretta" />
              <input
                value={risposta}
                onChange={event => aggiornaRisposta(index, choice, event.target.value)}
                placeholder={`Risposta ${choice + 1}`}
                className="flex-1 border rounded px-2 py-1 text-sm"
              />
            </label>
          ))}
          {domanda.risposte.length < MAX_ANSWERS && (
            <button type="button" onClick={() => aggiorna(index, { risposte: [...domanda.risposte, ''] })} className="text-xs text-primary hover:underline">+ risposta</button>
          )}
        </div>
      ))}
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setDomande(current => [...current, { testo: '', risposte: padAnswers([]), corretta: 0 }])}
          className="inline-flex items-center gap-1 rounded-lg border border-primary px-3 py-1.5 text-sm font-semibold text-primary hover:bg-gray-50"
        >
          <Plus size={14} /> Aggiungi domanda
        </button>
        <button type="button" onClick={salva} disabled={saving} className="rounded-lg bg-primary px-4 py-1.5 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50">
          {saving ? 'Salvataggio...' : 'Salva test'}
        </button>
      </div>
    </div>
  )
}
