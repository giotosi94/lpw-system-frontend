cd /workspace/lpw/frontend && cat > src/components/UserInitials.jsx <<'EOF'
export function getDisplayName(name) {
  let text = String(name || '').trim().replace(/\s+/g, ' ')
  const comma = text.indexOf(',')
  if (comma >= 0) {
    text = (text.slice(comma + 1).trim() + ' ' + text.slice(0, comma).trim()).trim()
  }
  return text
}

export function getInitials(name) {
  const parts = getDisplayName(name).split(' ').filter(Boolean)
  if (parts.length === 0) return ''
  const first = parts.at(0)
  if (parts.length === 1) return first.slice(0, 2).toUpperCase()
  return (first.charAt(0) + parts.at(-1).charAt(0)).toUpperCase()
}

export default function UserInitials({ name, showName = true }) {
  const initials = getInitials(name)

  if (!initials) {
    return <span className="text-xs text-gray-400" aria-label="Non assegnato">—</span>
  }

  const chipClass = 'inline-flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary ring-1 ring-primary/10'

  if (!showName) {
    return (
      <span role="img" aria-label={name} title={name} className={chipClass}>
        {initials}
      </span>
    )
  }

  return (
    <span className="inline-flex min-w-0 max-w-full items-center gap-2" title={name}>
      <span aria-hidden="true" className={chipClass}>{initials}</span>
      <span className="min-w-0 truncate text-sm text-gray-800">{getDisplayName(name)}</span>
    </span>
  )
}
EOF
