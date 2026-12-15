export function getInitials(name) {
  let text = String(name || '').trim()
  if (!text) return ''

  if (text.includes(',')) {
    const [last, ...rest] = text.split(',')
    text = `${rest.join(' ').trim()} ${last.trim()}`.trim()
  }

  const parts = text.split(/\s+/).filter(Boolean)
  if (parts.length === 0) return ''

  const first = [...parts[0]]
  if (parts.length === 1) return first.slice(0, 2).join('').toUpperCase()

  const last = [...parts[parts.length - 1]]
  return `${first[0]}${last[0]}`.toUpperCase()
}

export default function UserInitials({ name }) {
  const initials = getInitials(name)

  if (!initials) {
    return <span className="text-xs text-gray-400" aria-label="Non assegnato">—</span>
  }

  return (
    <span
      role="img"
      aria-label={name}
      title={name}
      className="inline-flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full bg-primary/10 text-[11px] font-bold tracking-wide text-primary ring-1 ring-primary/10"
    >
      {initials}
    </span>
  )
}
