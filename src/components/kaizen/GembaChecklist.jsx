import { useEffect, useState } from 'react'
import api from '../../services/api'

export const CHECKLIST_GEMBA_STANDARD = [
  { codice: 'BASE_SICUREZZA', label: 'Sicurezza: ripari, interblocchi, E-stop e accessi sono in ordine? Ci sono deroghe attive?' },
  { codice: 'BASE_PULIZIA', label: 'Pulizia e contaminazione: area e macchina rispettano lo standard? Sono note le fonti di sporco e i punti difficili da pulire?' },
  { codice: 'BASE_INTEGRITA', label: 'Serraggio e integrità meccanica: viti, staffe, sensori e connessioni sono in posizione e serrati? Ci sono usure o riparazioni provvisorie?' },
  { codice: 'BASE_LUBRIFICAZIONE', label: 'Lubrificazione: punti, tipo, quantità e frequenza sono corretti? I punti sono accessibili e identificati?' },
  { codice: 'BASE_REGOLAZIONI', label: 'Allineamento, regolazioni e set-point: ricette, parametri, posizioni, camme, sensori e visione rispettano il centerline documentato? Le modifiche sono tracciate?' },
  { codice: 'BASE_CONDIZIONI_OPERATIVE', label: 'Condizioni operative e di input: DOP e OPL sono aggiornati, chiari e applicati? Il personale è formato e certificato? Materiali e semilavorati sono a specifica? La manutenzione preventiva è in regola?' },
]

export const CHECKLIST_GEMBA_QUICK = [
  { codice: 'CONDIZIONI_BASE_RISPETTATE', label: 'Le condizioni di base sono rispettate (5S, Pulizia e lubrificazione)?' },
  { codice: 'CONOSCENZA_MACCHINA_PROCESSO', label: 'Le persone dimostrano conoscenza di macchina e processo?' },
  { codice: 'STANDARD_ESISTENTI', label: 'Esistono standard legati al problema (OPL, SOP)?' },
  { codice: 'STANDARD_CHIARI', label: 'Gli standard sono chiari e comprensibili?' },
  { codice: 'STANDARD_APPLICATI', label: 'Gli standard sono applicati correttamente?' },
  { codice: 'PERSONE_CONOSCONO_STANDARD', label: 'Le persone conoscono gli standard?' },
]

const VALORI = ['Si', 'No', 'N/A']

const conChiave = items => items.map(item => ({
  key: item.codice ? String(item.codice).trim().toLowerCase() : String(item._id || ''),
  label: item.label,
})).filter(item => item.key && item.label)

export function useGembaChecklist(tipo, defaults) {
  const [items, setItems] = useState(() => conChiave(defaults))
  useEffect(() => {
    let attivo = true
    api.get('/configurazioni/', { params: { tipo } })
      .then(res => {
        if (!attivo) return
        const configurate = (Array.isArray(res.data) ? res.data : []).filter(item => item.attivo !== false)
        setItems(conChiave(configurate.length ? configurate : defaults))
      })
      .catch(() => {})
    return () => { attivo = false }
  }, [tipo])
  return items
}

export default function GembaChecklist({ items, risposte = {}, onChange, locked = false }) {
  return (
    <div className="divide-y rounded-lg border">
      {items.map(item => {
        const risposta = risposte[item.key] || {}
        return (
          <div key={item.key} className="grid grid-cols-1 gap-2 px-3 py-2.5 md:grid-cols-[minmax(0,1fr)_auto_16rem] md:items-center md:gap-4">
            <p className="text-sm text-gray-800">{item.label}</p>
            <div className="flex gap-1.5" role="group" aria-label={item.label}>
              {VALORI.map(valore => (
                <button
                  key={valore}
                  type="button"
                  disabled={locked}
                  aria-pressed={risposta.valore === valore}
                  onClick={() => onChange(item.key, { ...risposta, valore: risposta.valore === valore ? '' : valore })}
                  className={`w-12 rounded border py-1 text-xs font-medium disabled:opacity-60 ${risposta.valore === valore ? 'bg-primary text-white border-primary' : 'bg-white text-gray-600 hover:bg-gray-50'}`}
                >
                  {valore}
                </button>
              ))}
            </div>
            <input
              placeholder="Osservazioni"
              aria-label={`Osservazioni: ${item.label}`}
              disabled={locked}
              value={risposta.osservazioni || ''}
              onChange={event => onChange(item.key, { ...risposta, osservazioni: event.target.value })}
              className="w-full rounded border px-2 py-1.5 text-xs"
            />
          </div>
        )
      })}
    </div>
  )
}
