import { useState } from 'react'
import { ChevronDown, ChevronUp, Plus, Trash2 } from 'lucide-react'
import { COLONNE_DEFAULT, nuovaChiaveCustom } from './masterplanUtils'
import { Modal, inputClass } from './MasterplanUi'

export default function MasterplanConfig({ config, onClose, onSave }) {
  const [colonne, setColonne] = useState(() => config.colonne.map(colonna => ({ ...colonna })))
  const [nuovoNome, setNuovoNome] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  function aggiorna(indice, patch) {
    setColonne(corrente => corrente.map((colonna, posizione) => (posizione === indice ? { ...colonna, ...patch } : colonna)))
  }

  function sposta(indice, delta) {
    const destinazione = indice + delta
    if (destinazione < 0 || destinazione >= colonne.length) return
    setColonne(corrente => {
      const copia = [...corrente]
      const spostata = copia[indice]
      copia[indice] = copia[destinazione]
      copia[destinazione] = spostata
      return copia
    })
  }

  function elimina(indice) {
    const colonna = colonne[indice]
    if (!window.confirm(`Eliminare la colonna “${colonna.label}”? I valori inseriti in questa colonna verranno cancellati.`)) return
    setColonne(corrente => corrente.filter((_, posizione) => posizione !== indice))
  }

  function aggiungi(event) {
    event.preventDefault()
    const nome = nuovoNome.trim()
    if (!nome) return
    if (colonne.length >= 30) {
      setError('Hai raggiunto il massimo di 30 colonne.')
      return
    }
    setColonne(corrente => [...corrente, { key: nuovaChiaveCustom(), label: nome, visibile: true, custom: true }])
    setNuovoNome('')
    setError('')
  }

  function ripristina() {
    if (!window.confirm('Ripristinare le colonne predefinite? Le colonne personalizzate verranno eliminate insieme ai loro valori.')) return
    setColonne(COLONNE_DEFAULT.map(colonna => ({ ...colonna })))
  }

  async function salva() {
    if (saving) return
    if (colonne.some(colonna => !colonna.label.trim())) {
      setError('Ogni colonna deve avere un nome.')
      return
    }
    setSaving(true)
    setError('')
    try {
      await onSave(colonne.map(colonna => ({ ...colonna, label: colonna.label.trim() })))
    } catch (err) {
      setError(err.message)
      setSaving(false)
    }
  }

  return (
    <Modal title="Colonne del Masterplan" subtitle="Scegli quali colonne mostrare, in che ordine e con che nome" onClose={onClose}>
      <div className="space-y-4">
        <ul className="divide-y rounded-lg border border-warm-border">
          {colonne.map((colonna, indice) => (
            <li key={colonna.key} className="flex flex-wrap items-center gap-2 px-3 py-2">
              <input
                type="checkbox"
                checked={colonna.visibile}
                disabled={colonna.key === 'nome'}
                onChange={event => aggiorna(indice, { visibile: event.target.checked })}
                aria-label={`Mostra la colonna ${colonna.label}`}
                title={colonna.key === 'nome' ? 'Questa colonna deve restare visibile' : undefined}
              />
              <input
                value={colonna.label}
                onChange={event => aggiorna(indice, { label: event.target.value })}
                maxLength={60}
                aria-label={`Nome della colonna ${colonna.label}`}
                className={`${inputClass} min-w-0 flex-1`}
              />
              {colonna.custom && <span className="rounded bg-amber-100 px-2 py-0.5 text-[11px] text-amber-800">personalizzata</span>}
              <div className="flex items-center">
                <button type="button" onClick={() => sposta(indice, -1)} disabled={indice === 0} aria-label={`Sposta su ${colonna.label}`} className="rounded p-1.5 text-gray-600 hover:bg-gray-100 disabled:opacity-30"><ChevronUp size={16} /></button>
                <button type="button" onClick={() => sposta(indice, 1)} disabled={indice === colonne.length - 1} aria-label={`Sposta giù ${colonna.label}`} className="rounded p-1.5 text-gray-600 hover:bg-gray-100 disabled:opacity-30"><ChevronDown size={16} /></button>
                {colonna.custom
                  ? <button type="button" onClick={() => elimina(indice)} aria-label={`Elimina ${colonna.label}`} className="rounded p-1.5 text-red-600 hover:bg-red-50"><Trash2 size={16} /></button>
                  : <span className="w-[30px]" aria-hidden="true" />}
              </div>
            </li>
          ))}
        </ul>

        <form onSubmit={aggiungi} className="flex flex-wrap items-center gap-2">
          <input value={nuovoNome} onChange={event => setNuovoNome(event.target.value)} maxLength={60} placeholder="Nome della nuova colonna (testo libero)" aria-label="Nome della nuova colonna" className={`${inputClass} min-w-0 flex-1`} />
          <button type="submit" disabled={!nuovoNome.trim()} className="inline-flex items-center gap-1.5 rounded-lg border border-warm-border bg-white px-3 py-2 text-sm text-gray-700 hover:bg-gray-50 disabled:opacity-50">
            <Plus size={15} /> Aggiungi colonna
          </button>
        </form>
        <p className="text-xs text-gray-500">Le colonne di base non si eliminano, si nascondono. Le colonne nuove sono campi di testo libero.</p>

        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}

        <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-4">
          <button type="button" onClick={ripristina} disabled={saving} className="px-4 py-2 border rounded-lg text-sm disabled:opacity-50">Ripristina predefinite</button>
          <div className="flex gap-2">
            <button type="button" onClick={onClose} disabled={saving} className="px-4 py-2 border rounded-lg text-sm disabled:opacity-50">Annulla</button>
            <button type="button" onClick={salva} disabled={saving} className="px-5 py-2 bg-primary text-white rounded-lg text-sm hover:bg-primary-light disabled:opacity-50">{saving ? 'Salvo...' : 'Salva'}</button>
          </div>
        </div>
      </div>
    </Modal>
  )
}
