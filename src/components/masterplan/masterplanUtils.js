export const COLONNE_DEFAULT = [
  { key: 'linea', label: 'Linea', visibile: true, custom: false },
  { key: 'perdita', label: 'Perdita attaccata', visibile: true, custom: false },
  { key: 'pillar', label: 'Pillar', visibile: true, custom: false },
  { key: 'nome', label: 'Nome progetto', visibile: true, custom: false },
  { key: 'progetto', label: 'Collegato a', visibile: true, custom: false },
  { key: 'stato', label: 'Status', visibile: true, custom: false },
  { key: 'leader', label: 'Leader', visibile: true, custom: false },
  { key: 'team', label: 'Team members', visibile: true, custom: false },
  { key: 'note', label: 'Note', visibile: true, custom: false },
  { key: 'inizio', label: 'Inizio', visibile: false, custom: false },
  { key: 'fine', label: 'Fine', visibile: false, custom: false },
]

export const LARGHEZZE = {
  linea: 150,
  perdita: 170,
  pillar: 90,
  nome: 320,
  progetto: 140,
  stato: 140,
  leader: 170,
  team: 200,
  note: 260,
  inizio: 110,
  fine: 110,
}

export function normalizzaTesto(value) {
  return String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()
}

export function iniziali(name) {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean)
  return parts.slice(0, 2).map(part => part[0]).join('').toUpperCase() || '?'
}

export function formatData(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value || '')
  return match ? `${match[3]}/${match[2]}/${match[1]}` : ''
}

export function colonneVisibili(config) {
  return (config && config.colonne ? config.colonne : COLONNE_DEFAULT).filter(colonna => colonna.visibile)
}

export function valoreOrdinamento(riga, key) {
  switch (key) {
    case 'pillar': return riga.pillar_sigla || ''
    case 'progetto': return riga.collegamento ? riga.collegamento.numero || '' : ''
    case 'stato': return riga.stato_effettivo || ''
    case 'leader': return riga.leader ? riga.leader.name : ''
    case 'team': return (riga.team || []).map(membro => membro.name).join(', ')
    case 'inizio':
    case 'fine': return riga[key] || ''
    case 'linea':
    case 'perdita':
    case 'nome':
    case 'note': return riga[key] || ''
    default: return (riga.extra || {})[key] || ''
  }
}

export function ordina(righe, sort) {
  if (!sort) return righe
  const direzione = sort.dir === 'desc' ? -1 : 1
  return [...righe].sort((a, b) => {
    const va = String(valoreOrdinamento(a, sort.key))
    const vb = String(valoreOrdinamento(b, sort.key))
    if (!va && !vb) return 0
    if (!va) return 1
    if (!vb) return -1
    return va.localeCompare(vb, 'it', { numeric: true, sensitivity: 'base' }) * direzione
  })
}

export function testoRicercabile(riga) {
  return normalizzaTesto([
    riga.nome,
    riga.linea,
    riga.perdita,
    riga.note,
    riga.pillar_sigla,
    riga.stato_effettivo,
    riga.leader ? riga.leader.name : '',
    ...(riga.team || []).map(membro => membro.name),
    riga.collegamento ? riga.collegamento.numero : '',
    riga.collegamento ? riga.collegamento.titolo : '',
    ...Object.values(riga.extra || {}),
  ].join(' '))
}

export function filtra(righe, filtri) {
  const ricerca = normalizzaTesto(filtri.q)
  return righe.filter(riga => {
    if (filtri.pillar && riga.pillar_id !== filtri.pillar) return false
    if (filtri.stato && riga.stato_effettivo !== filtri.stato) return false
    if (filtri.leader && !(riga.leader && riga.leader.name === filtri.leader)) return false
    if (filtri.nascondiChiusi && riga.chiuso) return false
    if (ricerca && !testoRicercabile(riga).includes(ricerca)) return false
    return true
  })
}

export function riepilogo(righe) {
  const chiusi = righe.filter(riga => riga.chiuso).length
  return { totale: righe.length, chiusi, aperti: righe.length - chiusi }
}

export function nuovaChiaveCustom() {
  return `c_${Math.random().toString(36).slice(2, 8).padEnd(6, '0')}`
}

export function emptyForm(statoDefault) {
  return {
    nome: '',
    pillar_id: '',
    linea: '',
    perdita: '',
    stato: statoDefault || '',
    leader: null,
    team: [],
    collegamento: null,
    inizio: '',
    fine: '',
    note: '',
    extra: {},
  }
}

export function rigaToForm(riga) {
  return {
    nome: riga.nome || '',
    pillar_id: riga.pillar_id || '',
    linea: riga.linea || '',
    perdita: riga.perdita || '',
    stato: riga.stato || '',
    leader: riga.leader ? { id: riga.leader.id, name: riga.leader.name } : null,
    team: (riga.team || []).map(membro => ({ id: membro.id, name: membro.name })),
    collegamento: riga.collegamento ? { ...riga.collegamento } : null,
    inizio: riga.inizio || '',
    fine: riga.fine || '',
    note: riga.note || '',
    extra: { ...(riga.extra || {}) },
  }
}

export function formToPayload(form, config) {
  const nome = form.nome.trim()
  if (!nome) return { error: 'Il nome del progetto è obbligatorio.' }
  if (form.inizio && form.fine && form.fine < form.inizio) return { error: 'La data di fine non può precedere quella di inizio.' }
  const consentite = new Set(config.colonne.filter(colonna => colonna.custom).map(colonna => colonna.key))
  const extra = {}
  Object.entries(form.extra || {}).forEach(([chiave, valore]) => {
    const testo = String(valore ?? '').trim()
    if (consentite.has(chiave) && testo) extra[chiave] = testo
  })
  return {
    payload: {
      nome,
      pillar_id: form.pillar_id || null,
      linea: form.linea.trim(),
      perdita: form.perdita.trim(),
      stato: form.stato || null,
      leader: form.leader ? { id: form.leader.id, name: form.leader.name } : null,
      team: form.team.map(membro => ({ id: membro.id, name: membro.name })),
      collegamento: form.collegamento ? { tipo: form.collegamento.tipo, id: form.collegamento.id } : null,
      inizio: form.inizio || null,
      fine: form.fine || null,
      note: form.note.trim(),
      extra,
    },
  }
}

export function coloreStato(label, stati) {
  const voce = (stati || []).find(item => item.label === label)
  return voce && voce.color ? voce.color : '#9ca3af'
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
