export const COLONNE_DEFAULT = [
  { key: 'linea', label: 'Linea', visibile: true, custom: false },
  { key: 'perdita', label: 'Perdita attaccata', visibile: true, custom: false },
  { key: 'pillar', label: 'Pillar', visibile: true, custom: false },
  { key: 'nome', label: 'Nome progetto', visibile: true, custom: false },
  { key: 'progetto', label: 'Collegato a', visibile: true, custom: false },
  { key: 'stato', label: 'Status', visibile: true, custom: false },
  { key: 'apertura', label: 'Apertura', visibile: true, custom: false },
  { key: 'leader', label: 'Leader', visibile: true, custom: false },
  { key: 'team', label: 'Team members', visibile: true, custom: false },
  { key: 'note', label: 'Note', visibile: true, custom: false },
  { key: 'inizio', label: 'Inizio', visibile: false, custom: false },
  { key: 'fine', label: 'Fine', visibile: false, custom: false },
]

export const COLUMN_META = {
  linea: { width: 120, min: 64 },
  perdita: { width: 180, min: 84 },
  pillar: { width: 84, min: 60 },
  nome: { width: 260, min: 130 },
  progetto: { width: 130, min: 84 },
  stato: { width: 120, min: 84 },
  apertura: { width: 114, min: 92 },
  leader: { width: 160, min: 84 },
  team: { width: 180, min: 90 },
  note: { width: 200, min: 80 },
  inizio: { width: 100, min: 88 },
  fine: { width: 100, min: 88 },
}

export const CUSTOM_META = { width: 150, min: 80 }
export const ACTIONS_WIDTH_VIEW = 52
export const ACTIONS_WIDTH_EDIT = 92
export const COLUMN_MAX_WIDTH = 900
export const WIDTHS_STORAGE_KEY = 'lpw_masterplan_column_widths_v1'

export function metaColonna(key) {
  return COLUMN_META[key] || CUSTOM_META
}

export function clampWidth(key, value) {
  const meta = metaColonna(key)
  return Math.min(Math.max(Math.round(value), meta.min), COLUMN_MAX_WIDTH)
}

export function fitWidths(colonne, disponibile) {
  const base = Object.fromEntries(colonne.map(colonna => [colonna.key, metaColonna(colonna.key).width]))
  const totale = colonne.reduce((somma, colonna) => somma + base[colonna.key], 0)
  if (!disponibile || disponibile <= 0 || totale <= 0) return base
  const risultato = {}
  let liberi = colonne.map(colonna => colonna.key)
  let spazio = disponibile
  for (let giro = 0; giro < colonne.length + 1 && liberi.length > 0; giro += 1) {
    const somma = liberi.reduce((acc, key) => acc + base[key], 0)
    const scala = spazio / somma
    const troppoStrette = liberi.filter(key => base[key] * scala < metaColonna(key).min)
    if (troppoStrette.length === 0) {
      liberi.forEach(key => { risultato[key] = clampWidth(key, base[key] * scala) })
      liberi = []
      break
    }
    troppoStrette.forEach(key => {
      risultato[key] = metaColonna(key).min
      spazio -= metaColonna(key).min
    })
    liberi = liberi.filter(key => !troppoStrette.includes(key))
    if (spazio <= 0) break
  }
  liberi.forEach(key => { risultato[key] = metaColonna(key).min })
  const differenza = disponibile - colonne.reduce((acc, colonna) => acc + risultato[colonna.key], 0)
  if (differenza !== 0) {
    const regolabile = colonne.map(colonna => colonna.key).filter(key => risultato[key] + differenza >= metaColonna(key).min && risultato[key] + differenza <= COLUMN_MAX_WIDTH)
    if (regolabile.length > 0) {
      const scelta = regolabile.reduce((migliore, key) => (risultato[key] > risultato[migliore] ? key : migliore), regolabile[0])
      risultato[scelta] += differenza
    }
  }
  return risultato
}

export function readStoredWidths() {
  try {
    const stored = JSON.parse(window.localStorage.getItem(WIDTHS_STORAGE_KEY) || 'null')
    if (!stored || typeof stored !== 'object') return {}
    const risultato = {}
    Object.keys(stored).forEach(key => {
      const valore = Number(stored[key])
      if (Number.isFinite(valore)) risultato[key] = clampWidth(key, valore)
    })
    return risultato
  } catch {
    return {}
  }
}

export function writeStoredWidths(widths) {
  try {
    window.localStorage.setItem(WIDTHS_STORAGE_KEY, JSON.stringify(widths))
  } catch {
    return
  }
}

export function clearStoredWidths() {
  try {
    window.localStorage.removeItem(WIDTHS_STORAGE_KEY)
  } catch {
    return
  }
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

export function oggiIso() {
  return new Date().toLocaleDateString('sv-SE')
}

export function annoApertura(riga) {
  const anno = String(riga.apertura || '').slice(0, 4)
  return /^\d{4}$/.test(anno) ? anno : ''
}

export function anniDisponibili(righe) {
  return [...new Set(righe.map(annoApertura).filter(Boolean))].sort((a, b) => Number(b) - Number(a))
}

export function colonneVisibili(config) {
  return (config && config.colonne ? config.colonne : COLONNE_DEFAULT).filter(colonna => colonna.visibile)
}

export function testoPerdita(riga) {
  return [riga.categoria_perdita, riga.perdita].filter(Boolean).join(' › ')
}

export function valoreOrdinamento(riga, key) {
  switch (key) {
    case 'pillar': return riga.pillar_sigla || ''
    case 'progetto': return riga.collegamento ? riga.collegamento.numero || '' : ''
    case 'stato': return riga.stato_effettivo || ''
    case 'perdita': return testoPerdita(riga)
    case 'leader': return riga.leader ? riga.leader.name : ''
    case 'team': return (riga.team || []).map(membro => membro.name).join(', ')
    case 'apertura':
    case 'inizio':
    case 'fine': return riga[key] || ''
    case 'linea':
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
    riga.categoria_perdita,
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
    if (filtri.anno && annoApertura(riga) !== filtri.anno) return false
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

export function perditeDiCategoria(perdite, categorie, categoriaLabel) {
  const categoria = categorie.find(item => item.label === categoriaLabel)
  if (!categoria) return []
  return perdite.filter(item => item.parent_id === categoria._id)
}

export function emptyForm(statoDefault) {
  return {
    nome: '',
    pillar_id: '',
    linea: '',
    categoria_perdita: '',
    perdita: '',
    stato: statoDefault || '',
    leader: null,
    team: [],
    collegamento: null,
    apertura: oggiIso(),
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
    categoria_perdita: riga.categoria_perdita || '',
    perdita: riga.perdita || '',
    stato: riga.stato || '',
    leader: riga.leader ? { id: riga.leader.id, name: riga.leader.name } : null,
    team: (riga.team || []).map(membro => ({ id: membro.id, name: membro.name })),
    collegamento: riga.collegamento ? { ...riga.collegamento } : null,
    apertura: riga.apertura || '',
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
      categoria_perdita: form.categoria_perdita || '',
      perdita: form.categoria_perdita ? form.perdita || '' : '',
      stato: form.stato || null,
      leader: form.leader ? { id: form.leader.id, name: form.leader.name } : null,
      team: form.team.map(membro => ({ id: membro.id, name: membro.name })),
      collegamento: form.collegamento ? { tipo: form.collegamento.tipo, id: form.collegamento.id } : null,
      apertura: form.apertura || null,
      inizio: form.inizio || null,
      fine: form.fine || null,
      note: form.note.trim(),
      extra,
    },
  }
}

export function coloreStato(label, stati) {
  const voce = (stati || []).find(item => item.label === label)
  if (!voce) return '#9ca3af'
  if (voce.color) return voce.color
  return voce.is_terminal ? '#16a34a' : '#3b82f6'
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

export function annoDaNomeFile(nome) {
  const match = /(20\d{2})/.exec(String(nome || ''))
  return match ? Number(match[1]) : null
}

export function valorePerdita(categoria, perdita) {
  return JSON.stringify([categoria || '', perdita || ''])
}

export function leggiValorePerdita(valore) {
  if (!valore) return null
  try {
    const [categoria, perdita] = JSON.parse(valore)
    return categoria ? { categoria, perdita: perdita || '' } : null
  } catch {
    return null
  }
}

export function opzioniPerdita(categorie, perdite) {
  const opzioni = []
  categorie.forEach(categoria => {
    opzioni.push({ value: valorePerdita(categoria.label, ''), label: `${categoria.label} (solo categoria)` })
    perdite.filter(perdita => perdita.parent_id === categoria._id).forEach(perdita => {
      opzioni.push({ value: valorePerdita(categoria.label, perdita.label), label: `${categoria.label} › ${perdita.label}` })
    })
  })
  return opzioni
}

export function costruisciRigaImport(item, mappa, annoDefault) {
  const perdita = leggiValorePerdita(mappa.perdita[item.perdita_chiave])
  const note = []
  if (item.perdita_testo && !perdita) note.push(`Perdita (Excel): ${item.perdita_testo}`)
  note.push(...item.note_extra)
  if (item.note) note.push(item.note)
  const fineValida = item.inizio && item.fine && item.fine < item.inizio ? null : item.fine
  return {
    nome: item.nome,
    pillar_id: mappa.pillar[item.pillar_chiave] || null,
    linea: item.linea || '',
    categoria_perdita: perdita ? perdita.categoria : '',
    perdita: perdita ? perdita.perdita : '',
    stato: mappa.stato[item.stato_chiave] || null,
    leader: item.leader ? { id: item.leader.id, name: item.leader.name } : null,
    team: (item.team || []).map(membro => ({ id: membro.id, name: membro.name })),
    collegamento: item.collegamento ? { tipo: item.collegamento.tipo, id: item.collegamento.id } : null,
    apertura: item.apertura || `${annoDefault}-01-01`,
    inizio: item.inizio || null,
    fine: fineValida || null,
    note: note.join('\n').slice(0, 3000),
    extra: {},
  }
}
