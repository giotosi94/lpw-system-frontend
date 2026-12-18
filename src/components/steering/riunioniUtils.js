export function oggiIso() {
  return new Date().toLocaleDateString('sv-SE')
}

export function titoloPredefinito() {
  const periodo = new Date().toLocaleDateString('it-IT', { month: 'long', year: 'numeric' })
  return `Steering committee ${periodo.charAt(0).toUpperCase()}${periodo.slice(1)}`
}

export const STATI_RIUNIONE = {
  aperta: { label: 'Aperta', color: '#1d4ed8', background: '#dbeafe' },
  chiusa: { label: 'Chiusa', color: '#166534', background: '#dcfce7' },
}

export function infoStatoRiunione(stato) {
  return STATI_RIUNIONE[stato] || STATI_RIUNIONE.aperta
}

export function personeUguali(a, b) {
  const lista = valore => (Array.isArray(valore) ? valore : []).map(persona => persona.id).sort().join(',')
  return lista(a) === lista(b)
}

export function datiToPayload(dati) {
  return {
    titolo: dati.titolo.trim(),
    data: dati.data,
    presenti: dati.presenti.map(persona => ({ id: persona.id, name: persona.name })),
    note: dati.note.trim(),
  }
}

export function validaDati(dati) {
  if (!dati.titolo.trim()) return 'Il titolo è obbligatorio.'
  if (!dati.data) return 'La data è obbligatoria.'
  return ''
}

export function raggruppaPerPilastro(voci, pillars) {
  const elenco = Array.isArray(pillars) ? pillars : []
  const ordine = new Map(elenco.map((pilastro, indice) => [pilastro._id, indice]))
  const gruppi = new Map()
  ;(voci || []).forEach(voce => {
    const id = voce.pillar_id && ordine.has(voce.pillar_id) ? voce.pillar_id : ''
    if (!gruppi.has(id)) gruppi.set(id, [])
    gruppi.get(id).push(voce)
  })
  const risultato = [...gruppi.entries()]
    .filter(([id]) => id)
    .sort((a, b) => ordine.get(a[0]) - ordine.get(b[0]))
    .map(([id, lista]) => ({ pillar: elenco.find(pilastro => pilastro._id === id), voci: lista }))
  if (gruppi.has('')) risultato.push({ pillar: null, voci: gruppi.get('') })
  return risultato
}

export function statiNuoviActionPlan(stati) {
  const elenco = (Array.isArray(stati) ? stati : []).filter(voce => voce && voce.label && !voce.is_terminal).map(voce => voce.label)
  return elenco.length ? elenco : ['Aperto']
}

export function statoIniziale(stati) {
  const elenco = statiNuoviActionPlan(stati)
  return elenco.find(nome => nome.toLowerCase() === 'aperto') || elenco.find(nome => nome.toLowerCase().includes('apert')) || elenco[0]
}

export function descrizionePredefinita(riunione) {
  const data = /^(\d{4})-(\d{2})-(\d{2})$/.exec(riunione.data || '')
  const quando = data ? ` del ${data[3]}/${data[2]}/${data[1]}` : ''
  return `Da ${riunione.titolo}${quando}`
}

export function formActionPlan(azione, riunione, stati) {
  return {
    titolo: azione.testo || '',
    descrizione: [azione.dettaglio, descrizionePredefinita(riunione)].filter(Boolean).join('\n\n').slice(0, 3000),
    responsabile: null,
    scadenza: '',
    pillar_id: azione.pillar_id || '',
    stato: statoIniziale(stati),
  }
}

export function validaActionPlan(form) {
  if (!form.titolo.trim()) return 'Il titolo è obbligatorio.'
  if (form.titolo.trim().length > 300) return 'Il titolo è troppo lungo (massimo 300 caratteri).'
  return ''
}

export function payloadActionPlan(form) {
  const payload = {
    titolo: form.titolo.trim(),
    descrizione: form.descrizione.trim(),
    stato: form.stato,
    parent_type: form.pillar_id ? 'pillar' : 'standalone',
  }
  if (form.responsabile) {
    payload.responsabile = form.responsabile.name
    payload.responsabile_id = form.responsabile.id
  }
  if (form.scadenza) payload.data_scadenza = `${form.scadenza}T00:00:00`
  if (form.pillar_id) {
    payload.parent_id = form.pillar_id
    payload.pillar_id = form.pillar_id
  }
  return payload
}

export function issueDaArgomento(sezione) {
  const descrizione = sezione.riepilogo || (sezione.punti || []).map(punto => (punto.titolo ? `${punto.titolo}: ${punto.testo}` : punto.testo)).join('\n')
  return {
    titolo: sezione.titolo.slice(0, 200),
    descrizione: descrizione.slice(0, 3000),
    pillar_id: sezione.pillar_id || '',
  }
}

export function validaVoce(testo) {
  const pulito = (testo || '').trim()
  if (!pulito) return 'Il testo è obbligatorio.'
  if (pulito.length > 1000) return 'Il testo è troppo lungo (massimo 1000 caratteri).'
  return ''
}

export function riepilogoImportazione(esito) {
  const parti = []
  if (esito.argomenti) parti.push(`${esito.argomenti} ${esito.argomenti === 1 ? 'argomento' : 'argomenti'}`)
  if (esito.azioni_trovate || esito.azioni_aggiunte) parti.push(`${esito.azioni_aggiunte} ${esito.azioni_aggiunte === 1 ? 'nuova azione' : 'nuove azioni'}`)
  if (!parti.length) return 'Niente di nuovo da importare.'
  const gia = esito.azioni_trovate - esito.azioni_aggiunte
  const presenti = gia > 0 ? ` (${gia} già ${gia === 1 ? 'presente' : 'presenti'})` : ''
  return `Importati ${parti.join(' e ')}${presenti}.`
}
