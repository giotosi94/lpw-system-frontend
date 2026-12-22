export const DRIVER_TIPI = [
  { id: 'scarto', label: 'Scarto' },
  { id: 'rework', label: 'Rework' },
  { id: 'seconda_qualita', label: 'Seconda qualità' },
  { id: 'manuale', label: 'Manuale' },
]

export function numero(value) {
  if (value === '' || value === null || value === undefined) return null
  const parsed = Number(String(value).replace(',', '.'))
  return Number.isFinite(parsed) ? parsed : null
}

export function valoreEffettivo(riga, driverInfo) {
  const tipo = riga && riga.driver_tipo
  if (tipo && tipo !== 'manuale' && driverInfo) {
    const valore = numero(driverInfo[tipo])
    if (valore !== null) return valore
  }
  return numero(riga && riga.valore)
}

export function usaDriver(riga, driverInfo) {
  const tipo = riga && riga.driver_tipo
  return Boolean(tipo && tipo !== 'manuale' && driverInfo && numero(driverInfo[tipo]) !== null)
}

export function calcolaRiga({ kpi, start, target, attuale, prodBase, prodVerifica, valore }) {
  const s = numero(start)
  const t = numero(target)
  const a = numero(attuale)
  const pb = numero(prodBase)
  const pv = numero(prodVerifica)
  const v = numero(valore)
  const serveBase = kpi === 'kg'
  const serveVerifica = kpi === 'kg' || kpi === '%'
  const risultato = {
    modo: serveVerifica ? 'volumi' : 'semplice',
    serveBase,
    serveVerifica,
    risparmioPct: s !== null && a !== null && s !== 0 ? (s - a) / Math.abs(s) * 100 : null,
    raggiungimento: s !== null && t !== null && a !== null && s !== t ? (s - a) / (s - t) * 100 : null,
    evitata: null,
    unitaEvitata: serveVerifica ? 'kg' : (kpi || ''),
    beneficio: null,
    problemi: [],
  }
  if (s === null || a === null) return risultato

  if (!serveVerifica) {
    risultato.evitata = s - a
    risultato.beneficio = v !== null ? (s - a) * v : null
    return risultato
  }

  if (s < 0 || a < 0) {
    risultato.problemi.push('Start e Attuale non possono essere negativi.')
    return risultato
  }

  if (kpi === '%') {
    if (s > 100 || a > 100) {
      risultato.problemi.push('Le percentuali devono essere comprese tra 0 e 100.')
      return risultato
    }
    if (pv !== null && pv > 0) {
      risultato.evitata = pv * (s - a) / 100
      risultato.beneficio = v !== null ? risultato.evitata * v : null
    }
    return risultato
  }

  if (pb !== null && pb > 0 && s > pb) {
    risultato.problemi.push('Start superiore alla produzione del periodo baseline.')
    return risultato
  }
  if (pv !== null && pv > 0 && a > pv) {
    risultato.problemi.push('Attuale superiore alla produzione del periodo di verifica.')
    return risultato
  }
  if (pb !== null && pb > 0 && pv !== null && pv > 0) {
    const attesa = pv * s / pb
    const evitata = attesa - a
    const prevista = s > 0 && t !== null ? (s - t) / s * 100 : null
    risultato.evitata = evitata
    risultato.risparmioPct = attesa > 0 ? evitata / attesa * 100 : null
    risultato.raggiungimento = prevista !== null && prevista > 0 && risultato.risparmioPct !== null ? risultato.risparmioPct / prevista * 100 : null
    risultato.beneficio = v !== null ? evitata * v : null
  }
  return risultato
}

export function totaleBeneficio(righe) {
  const conBeneficio = righe.filter(riga => riga.beneficio !== null && riga.beneficio !== undefined)
  return {
    haBeneficio: conBeneficio.length > 0,
    totale: conBeneficio.reduce((somma, riga) => somma + riga.beneficio, 0),
  }
}

export function messaggiVolumi(righe, prodBase, prodVerifica) {
  const messaggi = []
  const pb = numero(prodBase)
  const pv = numero(prodVerifica)
  if (righe.some(riga => riga.serveBase) && !(pb !== null && pb > 0)) messaggi.push('Indica la produzione del periodo baseline (kg).')
  if (righe.some(riga => riga.serveVerifica) && !(pv !== null && pv > 0)) messaggi.push('Indica la produzione del periodo di verifica (kg).')
  return messaggi
}
