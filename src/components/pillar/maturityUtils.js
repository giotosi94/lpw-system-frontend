export const CAMPI_SERIE = ['atteso', 'precedente', 'self', 'audit']

export function mediaCriteri(criteri, campo) {
  if (!criteri.length) return null
  let somma = 0
  for (const criterio of criteri) {
    const valore = criterio[campo]
    if (valore === null || valore === undefined) return null
    somma += valore
  }
  return somma / criteri.length
}

export function mediaSezione(griglia, sezioneId, campo) {
  return mediaCriteri(griglia.criteri.filter(criterio => criterio.sezione === sezioneId), campo)
}

export function punteggioSezione(griglia, sezioneId, campo) {
  const media = mediaSezione(griglia, sezioneId, campo)
  return media === null ? null : media / 4
}

export function punteggioTotale(griglia, campo) {
  let totale = 0
  for (const sezione of griglia.sezioni) {
    const parziale = punteggioSezione(griglia, sezione.id, campo)
    if (parziale === null) return null
    totale += parziale * sezione.peso
  }
  return totale
}

export function mediaAsse(griglia, asseId, campo) {
  return mediaCriteri(griglia.criteri.filter(criterio => criterio.asse === asseId), campo)
}

export function conteggio(griglia, campo) {
  return griglia.criteri.filter(criterio => criterio[campo] !== null && criterio[campo] !== undefined).length
}

export function riferimento(criterio) {
  if (criterio.audit !== null && criterio.audit !== undefined) return criterio.audit
  if (criterio.self !== null && criterio.self !== undefined) return criterio.self
  return null
}

export function gapCriterio(criterio) {
  const valore = riferimento(criterio)
  if (valore === null || criterio.atteso === null || criterio.atteso === undefined) return null
  return valore - criterio.atteso
}

export function classeGap(gap) {
  if (gap === null || gap === undefined) return 'neutro'
  if (gap < -1) return 'rosso'
  if (gap < 0) return 'giallo'
  if (gap === 0) return 'verde'
  return 'azzurro'
}

export function classeGapTotale(gap) {
  if (gap === null || gap === undefined) return 'neutro'
  if (gap < -0.2) return 'rosso'
  if (gap < -0.01) return 'giallo'
  return 'verde'
}

export function serieDiRiferimento(griglia) {
  const audit = punteggioTotale(griglia, 'audit')
  if (audit !== null) return { campo: 'audit', etichetta: 'Audit', valore: audit }
  const self = punteggioTotale(griglia, 'self')
  if (self !== null) return { campo: 'self', etichetta: 'Self', valore: self }
  return null
}

export function gapTotale(griglia) {
  const serie = serieDiRiferimento(griglia)
  const atteso = punteggioTotale(griglia, 'atteso')
  if (!serie || atteso === null) return null
  return { campo: serie.campo, etichetta: serie.etichetta, valore: serie.valore - atteso }
}

export function formatPct(valore) {
  if (valore === null || valore === undefined || !Number.isFinite(valore)) return '—'
  return `${(valore * 100).toFixed(1).replace('.', ',')}%`
}

export function formatMedia(valore) {
  if (valore === null || valore === undefined || !Number.isFinite(valore)) return '—'
  return valore.toFixed(2).replace('.', ',')
}

export function formatGap(gap) {
  if (gap === null || gap === undefined) return '—'
  return gap > 0 ? `+${gap}` : String(gap)
}

export function formatData(iso) {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return ''
  return iso.split('-').reverse().join('/')
}

export function origineSerie(griglia) {
  const fonte = griglia.precedente_fonte
  const anno = griglia.precedente_anno
  if (fonte === 'audit') return `Audit ${anno}`
  if (fonte === 'self') return `Self ${anno}`
  if (fonte === 'misto') return `Audit/Self ${anno}`
  return 'dal file'
}

export function annoSuccessivo(anni) {
  const numeri = anni.map(voce => Number(voce.anno)).filter(Number.isFinite)
  return numeri.length ? Math.max(...numeri) + 1 : new Date().getFullYear()
}

export function annoValido(valore) {
  const numero = Number(valore)
  return Number.isInteger(numero) && numero >= 2000 && numero <= 2100
}

export function annoDaNomeFile(nome) {
  const trovato = /(?:^|[^0-9])(20\d{2})(?![0-9])/.exec(String(nome || ''))
  return trovato ? Number(trovato[1]) : null
}

export function aggiornaCriterio(griglia, criterioId, patch) {
  return { ...griglia, criteri: griglia.criteri.map(criterio => (criterio.id === criterioId ? { ...criterio, ...patch } : criterio)) }
}

export function valoriDaSalvare(griglia) {
  const criteri = {}
  griglia.criteri.forEach(criterio => {
    criteri[criterio.id] = { atteso: criterio.atteso ?? null, self: criterio.self ?? null, audit: criterio.audit ?? null, commento: criterio.commento || '' }
  })
  return { criteri, date: { self: griglia.date?.self || null, audit: griglia.date?.audit || null } }
}

export function strutturaTabella(griglia) {
  const righe = []
  let sezioneCorrente = null
  let asseCorrente = null
  griglia.criteri.forEach(criterio => {
    if (criterio.sezione !== sezioneCorrente) {
      sezioneCorrente = criterio.sezione
      asseCorrente = null
      righe.push({ tipo: 'sezione', sezione: griglia.sezioni.find(voce => voce.id === criterio.sezione) })
    }
    if (criterio.sezione === 'implementazione' && criterio.asse !== asseCorrente) {
      asseCorrente = criterio.asse
      righe.push({ tipo: 'step', asse: griglia.assi.find(voce => voce.id === criterio.asse) })
    }
    righe.push({ tipo: 'criterio', criterio })
  })
  return righe
}
