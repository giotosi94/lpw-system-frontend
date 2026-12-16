export const MESI = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC']

export const CATEGORIE = [
  { id: 'P', label: 'Productivity', color: '#00a651' },
  { id: 'Q', label: 'Quality', color: '#1d6fd6' },
  { id: 'C', label: 'Cost', color: '#f5a800' },
  { id: 'D', label: 'Delivery', color: '#0e9aa7' },
  { id: 'S', label: 'Safety', color: '#c0392b' },
  { id: 'M', label: 'Morale', color: '#7030a0' },
]

export const UNITA_COMUNI = ['%', '#', 'h', 'kg', 'kg/h', '€', 'min']

export const DEFAULT_CONFIG = () => {
  const now = new Date()
  return {
    anno_corrente: now.getFullYear(),
    mese_ytd: Math.max(1, now.getMonth()),
    anni_storici: 6,
    vision_anno: now.getFullYear() + 3,
  }
}

export function categoriaInfo(id) {
  return CATEGORIE.find(item => item.id === id) || null
}

export function annoStorici(config) {
  const end = Number(config.anno_corrente) - 1
  const count = Number(config.anni_storici) || 6
  return Array.from({ length: count }, (_, index) => end - count + 1 + index)
}

export function meseLabel(config) {
  return MESI[Math.min(11, Math.max(0, Number(config.mese_ytd) - 1))] || ''
}

export function parseNumber(input) {
  const text = String(input ?? '').trim().replace(/\s+/g, '').replace(/%$/, '')
  if (text === '' || text === '-' || text === '\u2013' || text === '\u2014') return { ok: true, value: null }
  let normalized = text
  if (normalized.includes(',')) {
    normalized = normalized.replace(/\./g, '').replace(',', '.')
  } else if (/^-?[1-9]\d{0,2}(\.\d{3})+$/.test(normalized)) {
    normalized = normalized.replace(/\./g, '')
  }
  if (!/^-?\d+(\.\d+)?$/.test(normalized)) return { ok: false, value: null }
  const value = Number(normalized)
  return Number.isFinite(value) ? { ok: true, value } : { ok: false, value: null }
}

export function formatNumber(value, decimals, unit) {
  if (value === null || value === undefined || value === '') return '-'
  const number = Number(value)
  if (!Number.isFinite(number)) return '-'
  const digits = Math.min(4, Math.max(0, Number(decimals) || 0))
  const text = number.toLocaleString('it-IT', { minimumFractionDigits: digits, maximumFractionDigits: digits })
  return unit === '%' ? `${text}%` : text
}

export function toInputText(value) {
  if (value === null || value === undefined || value === '') return ''
  return String(value).replace('.', ',')
}

export function ytdStatus(row, config) {
  if (!row || row.rimando) return null
  const key = String(config.anno_corrente)
  const value = row.ytd ? row.ytd[key] : null
  const target = row.target_ytd ? row.target_ytd[key] : null
  if (value === null || value === undefined || target === null || target === undefined) return null
  const digits = Math.min(4, Math.max(0, Number(row.decimali) || 0))
  const rounded = Number(Number(value).toFixed(digits))
  const goal = Number(Number(target).toFixed(digits))
  if (row.direzione === 'giu') return rounded <= goal ? 'ok' : 'ko'
  return rounded >= goal ? 'ok' : 'ko'
}

export function safeHref(url) {
  const value = String(url || '').trim()
  if (/^https?:\/\//i.test(value)) return value
  if (value.startsWith('/') && !value.startsWith('//')) return value
  return null
}

export function emptyForm() {
  return {
    tipo: 'KPI',
    categoria: '',
    kmi_icona: '',
    nome: '',
    unita: '',
    direzione: 'su',
    decimali: 0,
    modo: 'valori',
    rimando_testo: '',
    rimando_url: '',
    anni: {},
    ytd_prec: '',
    ytd_corr: '',
    target_ytd: '',
    target_anno: '',
    vision: '',
    origine: 'manuale',
  }
}

export function rowToForm(row, config) {
  if (!row) return emptyForm()
  const anno = String(config.anno_corrente)
  const precedente = String(Number(config.anno_corrente) - 1)
  const anni = {}
  annoStorici(config).forEach(year => { anni[year] = toInputText(row.valori_anni ? row.valori_anni[year] : null) })
  return {
    tipo: row.tipo || 'KPI',
    categoria: row.categoria || '',
    kmi_icona: row.kmi_icona || '',
    nome: row.nome || '',
    unita: row.unita || '',
    direzione: row.direzione || 'su',
    decimali: row.decimali ?? 0,
    modo: row.rimando ? 'rimando' : 'valori',
    rimando_testo: row.rimando ? row.rimando.testo || '' : '',
    rimando_url: row.rimando ? row.rimando.url || '' : '',
    anni,
    ytd_prec: toInputText(row.ytd ? row.ytd[precedente] : null),
    ytd_corr: toInputText(row.ytd ? row.ytd[anno] : null),
    target_ytd: toInputText(row.target_ytd ? row.target_ytd[anno] : null),
    target_anno: toInputText(row.target_anno ? row.target_anno[anno] : null),
    vision: toInputText(row.vision),
    origine: row.origine || 'manuale',
  }
}

function applyValue(target, key, parsed) {
  if (parsed.value === null) delete target[key]
  else target[key] = parsed.value
}

export function formToPayload(form, config, existing) {
  const nome = String(form.nome || '').trim()
  if (!nome) return { error: 'Il nome dell\u2019indicatore \u00e8 obbligatorio.' }
  const base = {
    tipo: form.tipo === 'KAI' ? 'KAI' : 'KPI',
    categoria: form.tipo === 'KAI' ? null : (form.categoria || null),
    kmi_icona: form.kmi_icona || null,
    nome,
    unita: String(form.unita || '').trim(),
    direzione: form.direzione === 'giu' ? 'giu' : 'su',
    decimali: Math.min(4, Math.max(0, Number(form.decimali) || 0)),
    origine: form.origine || 'manuale',
    origine_config: existing && existing.origine_config ? existing.origine_config : {},
  }
  const valoriAnni = { ...(existing && existing.valori_anni ? existing.valori_anni : {}) }
  const ytd = { ...(existing && existing.ytd ? existing.ytd : {}) }
  const targetYtd = { ...(existing && existing.target_ytd ? existing.target_ytd : {}) }
  const targetAnno = { ...(existing && existing.target_anno ? existing.target_anno : {}) }
  let vision = existing && existing.vision !== undefined ? existing.vision : null

  if (form.modo === 'rimando') {
    const testo = String(form.rimando_testo || '').trim()
    if (!testo) return { error: 'Scrivi il testo del rimando (per esempio \u201cDashboard Operation\u201d).' }
    const url = String(form.rimando_url || '').trim()
    if (url && !safeHref(url)) return { error: 'Il link deve iniziare con http://, https:// oppure /.' }
    return {
      payload: { ...base, rimando: { testo, url: url || null }, valori_anni: valoriAnni, ytd, target_ytd: targetYtd, target_anno: targetAnno, vision },
    }
  }

  const anno = String(config.anno_corrente)
  const precedente = String(Number(config.anno_corrente) - 1)
  const fields = []
  annoStorici(config).forEach(year => fields.push({ label: String(year), raw: form.anni ? form.anni[year] : '', apply: parsed => applyValue(valoriAnni, String(year), parsed) }))
  fields.push({ label: `YTD ${precedente}`, raw: form.ytd_prec, apply: parsed => applyValue(ytd, precedente, parsed) })
  fields.push({ label: `YTD ${anno}`, raw: form.ytd_corr, apply: parsed => applyValue(ytd, anno, parsed) })
  fields.push({ label: 'Target YTD', raw: form.target_ytd, apply: parsed => applyValue(targetYtd, anno, parsed) })
  fields.push({ label: `TGT ${anno}`, raw: form.target_anno, apply: parsed => applyValue(targetAnno, anno, parsed) })
  fields.push({ label: 'Vision', raw: form.vision, apply: parsed => { vision = parsed.value } })
  for (const field of fields) {
    const parsed = parseNumber(field.raw)
    if (!parsed.ok) return { error: `Valore non valido in \u201c${field.label}\u201d: usa solo numeri (decimali con la virgola).` }
    field.apply(parsed)
  }
  return {
    payload: { ...base, rimando: null, valori_anni: valoriAnni, ytd, target_ytd: targetYtd, target_anno: targetAnno, vision },
  }
}
