export const SEP = '\u0001'

export function formatMigliaia(valore, decimali = 0) {
  const numero = Number(valore)
  if (!Number.isFinite(numero)) return ''
  const fissato = Math.abs(numero).toFixed(decimali)
  const [intero, frazione] = fissato.split('.')
  const migliaia = intero.replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  const testo = frazione ? `${migliaia},${frazione}` : migliaia
  return numero < 0 && Number(fissato) !== 0 ? `-${testo}` : testo
}

export function formatKg(valore) {
  const numero = Number(valore)
  if (!Number.isFinite(numero)) return '-'
  return formatMigliaia(numero, Number.isInteger(numero) ? 0 : 1)
}

export function formatPct(valore) {
  const numero = Number(valore)
  if (!Number.isFinite(numero)) return '-'
  return `${formatMigliaia(numero, 2).replace(/,00$/, '').replace(/(,\d)0$/, '$1')}%`
}

export function normalizzaLayout(salvato, campiValidi, maxRighe, iniziale) {
  const validi = new Set(campiValidi)
  const base = salvato && typeof salvato === 'object' ? salvato : iniziale
  const righe = []
  ;(Array.isArray(base.righe) ? base.righe : []).forEach(campo => {
    if (validi.has(campo) && !righe.includes(campo) && righe.length < maxRighe) righe.push(campo)
  })
  const filtri = {}
  Object.entries(base.filtri || {}).forEach(([campo, voci]) => {
    if (validi.has(campo) && !righe.includes(campo)) filtri[campo] = Array.isArray(voci) ? voci.map(String) : []
  })
  if (righe.length === 0) return { righe: [...iniziale.righe], filtri: {} }
  return { righe, filtri }
}

export function zonaDi(layout, campo) {
  if (layout.righe.includes(campo)) return 'righe'
  if (Object.prototype.hasOwnProperty.call(layout.filtri, campo)) return 'filtri'
  return 'campi'
}

export function sposta(layout, campo, zona, maxRighe, prima = null) {
  const righe = layout.righe.filter(c => c !== campo)
  const filtri = { ...layout.filtri }
  const valoriFiltro = filtri[campo]
  delete filtri[campo]
  if (zona === 'righe') {
    if (righe.length >= maxRighe) return layout
    const indice = prima ? righe.indexOf(prima) : -1
    if (indice >= 0) righe.splice(indice, 0, campo)
    else righe.push(campo)
  } else if (zona === 'filtri') {
    filtri[campo] = Array.isArray(valoriFiltro) ? valoriFiltro : []
  }
  if (righe.length === 0) return layout
  return { righe, filtri }
}

export function costruisciAlbero(dati, livelli) {
  const nuovo = (label, percorso) => ({ label, percorso, figli: new Map(), tot: 0 })
  const radice = nuovo('Totale', [])
  dati.forEach(voce => {
    let nodo = radice
    nodo.tot += voce.kg
    for (let i = 0; i < livelli; i += 1) {
      const chiave = voce.k[i]
      if (!nodo.figli.has(chiave)) nodo.figli.set(chiave, nuovo(chiave, [...nodo.percorso, chiave]))
      nodo = nodo.figli.get(chiave)
      nodo.tot += voce.kg
    }
  })
  return radice
}

export const figliOrdinati = nodo => [...nodo.figli.values()].sort((a, b) => b.tot - a.tot)

export function elementiPareto(nodo, top) {
  if (!nodo) return []
  const figli = figliOrdinati(nodo)
  const elementi = figli.slice(0, top).map(item => ({ id: item.label, label: item.label, value: Math.round(item.tot * 10) / 10 }))
  if (figli.length > top) {
    const resto = figli.slice(top)
    elementi.push({ id: '__altri', label: `Altri (${resto.length})`, value: Math.round(resto.reduce((somma, item) => somma + item.tot, 0) * 10) / 10, color: '#A5A5A5' })
  }
  return elementi
}

export function livelliPareto(albero, righe, focus) {
  if (!albero || !righe.length) return []
  const livelli = []
  let nodo = albero
  for (let i = 0; i < righe.length; i += 1) {
    livelli.push({ indice: i, campo: righe[i], nodo, percorso: focus.slice(0, i) })
    const scelta = focus[i]
    if (!scelta || !nodo.figli.has(scelta)) break
    nodo = nodo.figli.get(scelta)
  }
  return livelli
}

export function aggregaLocale(records, righe, filtri = {}, vuoto = '(vuoto)') {
  const etichetta = valore => (valore === null || valore === undefined || String(valore).trim() === '' ? vuoto : String(valore))
  const attivi = Object.entries(filtri).filter(([, voci]) => Array.isArray(voci) && voci.length > 0)
  const somme = new Map()
  let totale = 0
  records.forEach(record => {
    const kg = Number(record.kg) || 0
    if (!attivi.every(([campo, voci]) => voci.includes(etichetta(record[campo])))) return
    const k = righe.map(campo => etichetta(record[campo]))
    const chiave = k.join(SEP)
    const voce = somme.get(chiave) || { k, kg: 0 }
    voce.kg += kg
    somme.set(chiave, voce)
    totale += kg
  })
  return { righe, dati: [...somme.values()].filter(voce => voce.kg > 0), totale_kg: Math.round(totale * 10) / 10 }
}

export function valoriDistinti(records, campo, vuoto = '(vuoto)') {
  const somme = new Map()
  records.forEach(record => {
    const kg = Number(record.kg) || 0
    const valore = record[campo]
    const etichetta = valore === null || valore === undefined || String(valore).trim() === '' ? vuoto : String(valore)
    somme.set(etichetta, (somme.get(etichetta) || 0) + kg)
  })
  return [...somme.entries()].filter(([, kg]) => kg > 0).sort((x, y) => y[1] - x[1]).map(([valore]) => valore)
}
