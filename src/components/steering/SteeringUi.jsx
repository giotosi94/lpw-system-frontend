import { infoSemaforo, TIPI } from './steeringUtils'

export function Semaforo({ colore, size = 16, titolo }) {
  const info = infoSemaforo(colore)
  return (
    <span
      role="img"
      aria-label={`Semaforo ${info.label.toLowerCase()}`}
      title={titolo || info.label}
      className="inline-block shrink-0 rounded-full border border-black/10"
      style={{ width: size, height: size, backgroundColor: info.color, boxShadow: colore === 'grigio' ? 'none' : `0 0 0 3px ${info.color}22` }}
    />
  )
}

export function TipoBadge({ tipo }) {
  const info = TIPI[tipo] || TIPI.informativa
  return (
    <span className="inline-block whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-semibold" style={{ color: info.color, backgroundColor: info.background }}>
      {info.label}
    </span>
  )
}

export function PillarTag({ sigla, color, label }) {
  if (!sigla) return <span className="text-xs text-gray-500">Trasversale</span>
  return (
    <span className="inline-flex items-center gap-1.5 font-semibold" title={label || ''}>
      <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: color || '#6b7280' }} aria-hidden="true" />
      {sigla}
    </span>
  )
}
