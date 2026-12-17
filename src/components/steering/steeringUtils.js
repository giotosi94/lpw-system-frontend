export const SEMAFORI = {
  verde: { label: 'Verde', color: '#16a34a' },
  giallo: { label: 'Giallo', color: '#eab308' },
  rosso: { label: 'Rosso', color: '#dc2626' },
  grigio: { label: 'Nessun dato', color: '#9ca3af' },
}

export const TIPI = {
  decisione: { label: 'Da decidere', color: '#b45309', background: '#fef3c7' },
  informativa: { label: 'Informativa', color: '#374151', background: '#f3f4f6' },
}

export const STATI_ISSUE = [
  { id: 'aperta', label: 'Aperta' },
  { id: 'in_corso', label: 'In corso' },
  { id: 'chiusa', label: 'Chiusa' },
]

export const AREE = {
  kpi: { titolo: 'KPI/KAI Trend' },
  loss: { titolo: 'Loss Reduction Projects' },
}

export function infoSemaforo(colore) {
  return SEMAFORI[colore] || SEMAFORI.grigio
}

export function normalizzaTesto(value) {
  return String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()
}

export function formatData(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value || '')
  return match ? `${match[3]}/${match[2]}/${match[1]}` : ''
}

export function formatDataOra(value) {
  const data = value ? new Date(value) : null
  if (!data || Number.isNaN(data.getTime())) return ''
  return data.toLocaleDateString('it-IT', { day: '2-digit', month: '2-digit', year: 'numeric' })
}

export function formatNumero(value, decimali, unita) {
  if (value === null || value === undefined || value === '') return '-'
  const numero = Number(value)
  if (!Number.isFinite(numero)) return '-'
  const cifre = Math.min(4, Math.max(0, Number(decimali) || 0))
  const testo = numero.toLocaleString('it-IT', { minimumFractionDigits: cifre, maximumFractionDigits: cifre })
  return unita === '%' ? `${testo}%` : testo
}

export function descriviKpi(kpi) {
  if (!kpi.conteggiati) return 'Nessun indicatore con target YTD'
  return `${kpi.in_target} su ${kpi.conteggiati} in target`
}

export function descriviLoss(loss) {
  if (!loss.aperti) return loss.totali ? 'Tutti i progetti chiusi' : 'Nessun progetto'
  const parti = [`${loss.aperti} ${loss.aperti === 1 ? 'aperto' : 'aperti'}`]
  parti.push(loss.in_ritardo ? `${loss.in_ritardo} in ritardo` : 'nessun ritardo')
  return parti.join(' · ')
}

export function percentuale(value) {
  return `${Math.round(Number(value) * 100)}%`
}

export function ordinaIssue(righe, sort) {
  const copia = [...righe]
  if (sort) {
    const direzione = sort.dir === 'desc' ? -1 : 1
    return copia.sort((a, b) => {
      const va = String(valoreOrdinamento(a, sort.key))
      const vb = String(valoreOrdinamento(b, sort.key))
      if (!va && !vb) return 0
      if (!va) return 1
      if (!vb) return -1
      return va.localeCompare(vb, 'it', { numeric: true, sensitivity: 'base' }) * direzione
    })
  }
  return copia.sort((a, b) => {
    if (a.chiusa !== b.chiusa) return a.chiusa ? 1 : -1
    if (a.scaduta !== b.scaduta) return a.scaduta ? -1 : 1
    if (a.tipo !== b.tipo) return a.tipo === 'decisione' ? -1 : 1
    const sa = a.scadenza || '9999-99-99'
    const sb = b.scadenza || '9999-99-99'
    if (sa !== sb) return sa < sb ? -1 : 1
    return String(b.created_at || '').localeCompare(String(a.created_at || ''))
  })
}

export function valoreOrdinamento(issue, key) {
  switch (key) {
    case 'pillar': return issue.pillar_sigla || ''
    case 'owner': return issue.owner ? issue.owner.name : ''
    case 'collegamento': return issue.collegamento ? issue.collegamento.numero || '' : ''
    case 'stato': return issue.stato_effettivo || ''
    case 'tipo': return issue.tipo === 'decisione' ? '0' : '1'
    default: return issue[key] || ''
  }
}

export function filtraIssue(righe, filtri) {
  const ricerca = normalizzaTesto(filtri.q)
  return righe.filter(issue => {
    if (filtri.pillar === '__trasversali') {
      if (issue.pillar_id) return false
    } else if (filtri.pillar && issue.pillar_id !== filtri.pillar) return false
    if (filtri.tipo && issue.tipo !== filtri.tipo) return false
    if (filtri.owner && !(issue.owner && issue.owner.name === filtri.owner)) return false
    if (filtri.stato === 'aperte' && issue.chiusa) return false
    if (filtri.stato === 'chiuse' && !issue.chiusa) return false
    if (ricerca) {
      const testo = normalizzaTesto([issue.titolo, issue.descrizione, issue.pillar_sigla, issue.owner ? issue.owner.name : '', issue.collegamento ? `${issue.collegamento.numero} ${issue.collegamento.titolo}` : ''].join(' '))
      if (!testo.includes(ricerca)) return false
    }
    return true
  })
}

export function riepilogoIssue(righe) {
  const aperte = righe.filter(issue => !issue.chiusa)
  return {
    totale: righe.length,
    aperte: aperte.length,
    chiuse: righe.length - aperte.length,
    decisioni: aperte.filter(issue => issue.tipo === 'decisione').length,
    scadute: aperte.filter(issue => issue.scaduta).length,
  }
}

export function emptyIssue(pillarId) {
  return { titolo: '', descrizione: '', pillar_id: pillarId || '', owner: null, scadenza: '', tipo: 'informativa', stato: 'aperta', collegamento: null }
}

export function issueToForm(issue) {
  return {
    titolo: issue.titolo || '',
    descrizione: issue.descrizione || '',
    pillar_id: issue.pillar_id || '',
    owner: issue.owner ? { id: issue.owner.id, name: issue.owner.name } : null,
    scadenza: issue.scadenza || '',
    tipo: issue.tipo || 'informativa',
    stato: issue.stato || 'aperta',
    collegamento: issue.collegamento ? { ...issue.collegamento } : null,
  }
}

export function formToPayload(form) {
  const titolo = form.titolo.trim()
  if (!titolo) return { error: 'Il titolo è obbligatorio.' }
  return {
    payload: {
      titolo,
      descrizione: form.descrizione.trim(),
      pillar_id: form.pillar_id || null,
      owner: form.owner ? { id: form.owner.id, name: form.owner.name } : null,
      scadenza: form.scadenza || null,
      tipo: form.tipo === 'decisione' ? 'decisione' : 'informativa',
      stato: form.stato || 'aperta',
      collegamento: form.collegamento ? { tipo: form.collegamento.tipo, id: form.collegamento.id } : null,
    },
  }
}

export function issueToPayload(issue, stato) {
  return formToPayload({ ...issueToForm(issue), stato }).payload
}

export function opzioniUniche(valori) {
  const visti = new Set()
  const risultato = []
  valori.forEach(valore => {
    const testo = String(valore || '').trim()
    const chiave = normalizzaTesto(testo)
    if (testo && !visti.has(chiave)) {
      visti.add(chiave)
      risultato.push(testo)
    }
  })
  return risultato
}
