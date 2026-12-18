export const CATEGORIE_IMPORT = [
  { id: 'lpw_concetti_base', label: 'LPW - Concetti base' },
  { id: 'step_pilastro', label: 'Step Pilastro' },
  { id: 'lpw_team_management', label: 'LPW - Team Management' },
  { id: 'lpw_strumenti', label: 'LPW - Strumenti e metodologie dei Pilastri' },
  { id: 'lpw_metodologie_generali', label: 'LPW - Metodologie generali' },
  { id: 'metodologie_supplementari', label: 'Metodologie supplementari specifiche di pilastro' },
]

export const CAMPI = ['starting', 'current', 'target']

export function annoDaNomeFile(nome) {
  const trovato = /(?:^|[^0-9])(20\d{2})(?:[^0-9]|$)/.exec(String(nome || ''))
  return trovato ? Number(trovato[1]) : null
}

export function annoValido(valore) {
  return /^20\d{2}$/.test(String(valore ?? '').trim())
}

export function messaggioErrore(err, fallback) {
  const dettaglio = err && err.response && err.response.data ? err.response.data.detail : null
  if (typeof dettaglio === 'string' && dettaglio) return dettaglio
  if (Array.isArray(dettaglio) && dettaglio.length) {
    const testi = dettaglio.map(voce => String((voce && voce.msg) || '').replace(/^Value error,\s*/i, '')).filter(Boolean)
    if (testi.length) return testi.slice(0, 2).join('. ')
  }
  return fallback || 'Operazione non riuscita. Riprova.'
}

export function selezioniIniziali(analisi) {
  return analisi.membri.map(membro => ({
    inclusa: !membro.nascosto && !membro.duplicato && membro.n_valori > 0 && Boolean(membro.utente),
    utente: membro.utente ? { id: membro.utente.id, name: membro.utente.name } : null,
  }))
}

export function competenzeEscluseIniziali(analisi) {
  return analisi.competenze.filter(voce => voce.nascosta || voce.duplicata).map(voce => voce.col)
}

export function competenzeIncluse(analisi, escluse) {
  return analisi.competenze.filter(voce => !escluse.includes(voce.col) && !voce.duplicata)
}

export function raggruppaCompetenze(analisi) {
  return CATEGORIE_IMPORT
    .map(categoria => ({ ...categoria, voci: analisi.competenze.filter(voce => voce.categoria_id === categoria.id) }))
    .filter(gruppo => gruppo.voci.length > 0)
}

function celleDelMembro(membro, incluse) {
  const celle = []
  incluse.forEach(competenza => {
    const valori = membro.valori[competenza.col]
    if (!valori) return
    CAMPI.forEach(campo => {
      if (valori[campo] !== undefined && valori[campo] !== null) celle.push({ competenza, campo, valore: valori[campo] })
    })
  })
  return celle
}

export function contaCelle(analisi, membro, utente, escluse) {
  const incluse = competenzeIncluse(analisi, escluse)
  const bloccato = Boolean(analisi.matrice && analisi.matrice.starting_locked)
  const esistenti = analisi.matrice && analisi.matrice.valori ? analisi.matrice.valori : {}
  const conteggio = { nuove: 0, diverse: 0, uguali: 0, saltate: 0 }
  celleDelMembro(membro, incluse).forEach(({ competenza, campo, valore }) => {
    if (campo === 'starting' && bloccato) {
      conteggio.saltate += 1
      return
    }
    const attuale = utente && competenza.esistente_id ? (esistenti[`${utente.id}_${competenza.esistente_id}`] || {})[campo] : null
    if (attuale === null || attuale === undefined) conteggio.nuove += 1
    else if (attuale === valore) conteggio.uguali += 1
    else conteggio.diverse += 1
  })
  return conteggio
}

export function riepilogoSelezione(analisi, selezioni, escluse) {
  const incluse = competenzeIncluse(analisi, escluse)
  const totale = { membri: 0, competenze: incluse.length, nuoveCompetenze: incluse.filter(voce => !voce.esistente_id).length, nuove: 0, diverse: 0, uguali: 0, saltate: 0 }
  analisi.membri.forEach((membro, indice) => {
    const scelta = selezioni[indice]
    if (!scelta || !scelta.inclusa || !scelta.utente) return
    totale.membri += 1
    const conteggio = contaCelle(analisi, membro, scelta.utente, escluse)
    totale.nuove += conteggio.nuove
    totale.diverse += conteggio.diverse
    totale.uguali += conteggio.uguali
    totale.saltate += conteggio.saltate
  })
  return totale
}

export function costruisciPayload(analisi, selezioni, escluse) {
  const incluse = competenzeIncluse(analisi, escluse)
  if (incluse.length === 0) return { errore: 'Scegli almeno una competenza da importare.' }
  const colonne = new Set(incluse.map(voce => voce.col))
  const membri = []
  const visti = new Set()
  for (let indice = 0; indice < analisi.membri.length; indice += 1) {
    const membro = analisi.membri[indice]
    const scelta = selezioni[indice]
    if (!scelta || !scelta.inclusa) continue
    if (!scelta.utente) return { errore: `Scegli l'utente di LPW per ${membro.nome}.` }
    if (visti.has(scelta.utente.id)) return { errore: `${scelta.utente.name} è scelto più di una volta: togli una delle righe.` }
    visti.add(scelta.utente.id)
    const valori = {}
    Object.entries(membro.valori).forEach(([colonna, cella]) => {
      if (colonne.has(colonna)) valori[colonna] = { ...cella }
    })
    membri.push({ user_id: scelta.utente.id, valori })
  }
  if (membri.length === 0) return { errore: 'Scegli almeno un membro da importare.' }
  return {
    payload: {
      competenze: incluse.map(voce => ({ col: voce.col, codice: voce.codice, label: voce.label, categoria_id: voce.categoria_id, ordine: voce.ordine })),
      membri,
    },
  }
}

export function testoEsito(esito, sigla, anno) {
  const membri = esito.membri_aggiunti + esito.membri_aggiornati
  const parti = [
    `Importati ${membri} ${membri === 1 ? 'membro' : 'membri'} nella matrice ${sigla} ${anno} (${esito.membri_aggiunti} ${esito.membri_aggiunti === 1 ? 'nuovo' : 'nuovi'}, ${esito.membri_aggiornati} già presenti).`,
    `Competenze: ${esito.competenze_nuove} ${esito.competenze_nuove === 1 ? 'nuova' : 'nuove'}, ${esito.competenze_esistenti} già presenti.`,
    `Celle: ${esito.celle_nuove} nuove, ${esito.celle_aggiornate} aggiornate, ${esito.celle_invariate} invariate.`,
  ]
  if (esito.starting_saltati) parti.push(`Lo Starting di ${esito.starting_saltati} celle non è stato importato perché è ereditato dall'anno precedente.`)
  if (esito.matrice_creata) parti.push(`La matrice ${anno} è stata creata.`)
  return parti.join(' ')
}
