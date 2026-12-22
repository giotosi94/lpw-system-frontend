const CENTRO_X = 170
const CENTRO_Y = 150
const RAGGIO = 100
const LIVELLI_ANELLO = [1, 2, 3, 4]

function punto(indice, totale, valore, raggio = RAGGIO) {
  const angolo = -Math.PI / 2 + (indice * 2 * Math.PI) / totale
  const distanza = (raggio * valore) / 4
  return [CENTRO_X + distanza * Math.cos(angolo), CENTRO_Y + distanza * Math.sin(angolo), angolo]
}

function ancora(angolo) {
  const coseno = Math.cos(angolo)
  if (coseno > 0.3) return 'start'
  if (coseno < -0.3) return 'end'
  return 'middle'
}

export default function MaturityRadar({ assi, serie }) {
  const totale = assi.length
  if (totale < 3) return null
  const visibili = serie.filter(voce => voce.valori.length === totale && voce.valori.every(valore => valore !== null && valore !== undefined))
  const descrizione = `Radar con ${totale} assi: ${assi.map(asse => asse.label).join(', ')}. Serie mostrate: ${visibili.map(voce => voce.etichetta).join(', ') || 'nessuna'}.`
  return (
    <svg viewBox="0 0 340 300" width="100%" role="img" aria-label={descrizione} className="block">
      {LIVELLI_ANELLO.map(livello => (
        <polygon
          key={livello}
          points={assi.map((_, indice) => punto(indice, totale, livello).slice(0, 2).join(',')).join(' ')}
          fill="none"
          stroke={livello === 4 ? '#c9a227' : '#e6ddd2'}
          strokeWidth={livello === 4 ? 1.6 : 1}
        />
      ))}
      {assi.map((asse, indice) => {
        const [x, y] = punto(indice, totale, 4)
        const [lx, ly, angolo] = punto(indice, totale, 4, RAGGIO + 12)
        return (
          <g key={asse.id}>
            <line x1={CENTRO_X} y1={CENTRO_Y} x2={x} y2={y} stroke="#e6ddd2" />
            <text x={lx} y={ly + 3} fontSize="9" textAnchor={ancora(angolo)} fill="#5a4a3c">{asse.label}</text>
          </g>
        )
      })}
      {visibili.map(voce => (
        <polygon
          key={voce.chiave}
          data-serie={voce.chiave}
          points={voce.valori.map((valore, indice) => punto(indice, totale, valore).slice(0, 2).join(',')).join(' ')}
          fill={voce.riempi ? voce.colore : 'none'}
          fillOpacity={voce.riempi ? 0.14 : 0}
          stroke={voce.colore}
          strokeWidth="2"
          strokeDasharray={voce.tratteggio ? '4 3' : undefined}
        />
      ))}
    </svg>
  )
}
