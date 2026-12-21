export const CAMPI = [
  { key: 'business_area', header: 'BUSINESS AREA', label: 'Business Area', size: 9, cls: 'hk-ba' },
  { key: 'kmi_business', header: 'KMI BUSINESS', label: 'KMI Business', size: 9, cls: 'hk-kb' },
  { key: 'kmi_operations', header: 'KMI OPERATIONS', label: 'KMI Operations', size: 10, cls: 'hk-ko' },
  { key: 'operations_area', header: 'OPERATIONS AREA', label: 'Operations Area', size: 10, cls: 'hk-oa' },
  { key: 'strategy', header: 'Strategy', label: 'Strategy', size: 14, cls: 'hk-st' },
  { key: 'vision_3y', header: 'Strategy Vision 3Y', label: 'Strategy Vision 3Y', size: 14, cls: 'hk-v3' },
  { key: 'vision_anno', header: null, label: 'Strategy Vision (anno)', size: 14, cls: 'hk-va' },
  { key: 'pilastri', header: 'Pillar', label: 'Pillar', size: 11, cls: 'hk-pi' },
  { key: 'owner', header: 'OWNER', label: 'Owner', size: 11, cls: 'hk-ow' },
]

export const CAMPI_TESTO = CAMPI.filter(campo => campo.key !== 'pilastri').map(campo => campo.key)

const ALIAS = { L: 'LF', ENV: 'E', SAF: 'S' }

export function siglaCanonica(sigla) {
  const pulita = String(sigla || '').toUpperCase().replace(/[^A-Z0-9]/g, '')
  return ALIAS[pulita] || pulita
}

export function valoreCampo(row, key) {
  if (key === 'pilastri') return (row.pilastri || []).join(', ')
  return String(row[key] || '').trim()
}

function uguale(a, b) {
  return a.replace(/\s+/g, ' ').toLowerCase() === b.replace(/\s+/g, ' ').toLowerCase()
}

export function calcolaSpan(righe, keys) {
  const spans = righe.map(() => ({}))
  keys.forEach((key, posizione) => {
    let inizio = 0
    while (inizio < righe.length) {
      const testo = valoreCampo(righe[inizio], key)
      let fine = inizio + 1
      while (fine < righe.length) {
        const stessoValore = uguale(valoreCampo(righe[fine], key), testo)
        const stessoPadre = keys.slice(0, posizione).every(padre => uguale(valoreCampo(righe[fine], padre), valoreCampo(righe[inizio], padre)))
        if (!stessoValore || !stessoPadre) break
        fine += 1
      }
      spans[inizio][key] = fine - inizio
      for (let indice = inizio + 1; indice < fine; indice += 1) spans[indice][key] = 0
      inizio = fine
    }
  })
  return spans
}

export function campiVisibili(righe) {
  if (!righe.length) return CAMPI
  return CAMPI.filter(campo => righe.some(row => valoreCampo(row, campo.key)))
}

export function righeDelPilastro(righe, sigla) {
  const cercata = siglaCanonica(sigla)
  if (!cercata) return []
  return righe.filter(row => (row.pilastri || []).some(item => siglaCanonica(item) === cercata))
}

export function mappaPilastri(pillars) {
  const mappa = new Map()
  ;(pillars || []).forEach(pillar => {
    const chiave = siglaCanonica(pillar.sigla)
    if (chiave && !mappa.has(chiave)) mappa.set(chiave, pillar)
  })
  return mappa
}

export function suggerimenti(righe, key) {
  const visti = new Map()
  righe.forEach(row => {
    const testo = valoreCampo(row, key)
    if (testo && !visti.has(testo.toLowerCase())) visti.set(testo.toLowerCase(), testo)
  })
  return [...visti.values()].sort((a, b) => a.localeCompare(b, 'it'))
}
