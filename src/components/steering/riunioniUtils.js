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

export function decisioneToPayload(voce) {
  return { id: voce._id || null, testo: voce.testo.trim(), pillar_id: voce.pillar_id || null }
}

export function azioneToPayload(voce) {
  return {
    id: voce._id || null,
    testo: voce.testo.trim(),
    pillar_id: voce.pillar_id || null,
    owner: voce.owner ? { id: voce.owner.id, name: voce.owner.name } : null,
    owner_testo: voce.owner ? '' : voce.owner_testo || '',
    scadenza: voce.scadenza || null,
    fatta: Boolean(voce.fatta),
  }
}

export function validaContenuto(decisioni, azioni) {
  if (decisioni.some(voce => !voce.testo.trim())) return 'Ogni decisione deve avere un testo (o eliminala).'
  if (azioni.some(voce => !voce.testo.trim())) return 'Ogni azione deve avere un testo (o eliminala).'
  return ''
}

export function firmaContenuto(decisioni, azioni) {
  return JSON.stringify([decisioni.map(decisioneToPayload), azioni.map(azioneToPayload)])
}

export function stateIniziale(anteprima) {
  return {
    riepilogo: Boolean(anteprima.riepilogo),
    decisioni: anteprima.decisioni.map(voce => ({ inclusa: true, pillar_id: voce.pillar_id || '' })),
    azioni: anteprima.azioni.map(voce => ({ inclusa: true, pillar_id: voce.pillar_id || '' })),
    hot_issues: anteprima.hot_issues.map(voce => ({ inclusa: !voce.duplicato, pillar_id: voce.pillar_id || '', tipo: voce.tipo })),
  }
}

export function contaSelezionate(selezione) {
  const conta = lista => lista.filter(voce => voce.inclusa).length
  return conta(selezione.decisioni) + conta(selezione.azioni) + conta(selezione.hot_issues) + (selezione.riepilogo ? 1 : 0)
}

export function costruisciApplica(anteprima, selezione) {
  return {
    riepilogo: selezione.riepilogo ? anteprima.riepilogo : null,
    decisioni: anteprima.decisioni
      .map((voce, indice) => ({ voce, scelta: selezione.decisioni[indice] }))
      .filter(({ scelta }) => scelta.inclusa)
      .map(({ voce, scelta }) => ({ testo: voce.testo, pillar_id: scelta.pillar_id || null })),
    azioni: anteprima.azioni
      .map((voce, indice) => ({ voce, scelta: selezione.azioni[indice] }))
      .filter(({ scelta }) => scelta.inclusa)
      .map(({ voce, scelta }) => ({
        testo: voce.testo,
        pillar_id: scelta.pillar_id || null,
        owner: voce.owner ? { id: voce.owner.id, name: voce.owner.name } : null,
        owner_testo: voce.owner ? '' : voce.owner_testo || '',
        scadenza: voce.scadenza || null,
        fatta: false,
      })),
    hot_issues: anteprima.hot_issues
      .map((voce, indice) => ({ voce, scelta: selezione.hot_issues[indice] }))
      .filter(({ scelta }) => scelta.inclusa)
      .map(({ voce, scelta }) => ({
        titolo: voce.titolo,
        descrizione: voce.descrizione || '',
        pillar_id: scelta.pillar_id || null,
        owner: voce.owner ? { id: voce.owner.id, name: voce.owner.name } : null,
        scadenza: voce.scadenza || null,
        tipo: scelta.tipo || voce.tipo,
      })),
  }
}

export function riepilogoApplicazione(esito) {
  const parti = []
  if (esito.decisioni_aggiunte) parti.push(`${esito.decisioni_aggiunte} ${esito.decisioni_aggiunte === 1 ? 'decisione' : 'decisioni'}`)
  if (esito.azioni_aggiunte) parti.push(`${esito.azioni_aggiunte} ${esito.azioni_aggiunte === 1 ? 'azione' : 'azioni'}`)
  if (esito.hot_issues_create) parti.push(`${esito.hot_issues_create} ${esito.hot_issues_create === 1 ? 'hot issue' : 'hot issues'}`)
  let testo = parti.length ? `Aggiunte ${parti.join(', ')}.` : 'Nessuna voce nuova da aggiungere.'
  if (esito.hot_issues_saltate) testo += ` ${esito.hot_issues_saltate} ${esito.hot_issues_saltate === 1 ? 'hot issue era già presente' : 'hot issues erano già presenti'} e non ${esito.hot_issues_saltate === 1 ? 'è stata' : 'sono state'} ripetut${esito.hot_issues_saltate === 1 ? 'a' : 'e'}.`
  return testo
}
