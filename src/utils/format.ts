const dateTime = new Intl.DateTimeFormat('pt-BR', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'America/Sao_Paulo',
})
const shortDateTime = new Intl.DateTimeFormat('pt-BR', {
  day: '2-digit',
  month: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'America/Sao_Paulo',
})

export function formatDateTime(value: string | Date | null | undefined): string {
  if (!value) return '—'
  return dateTime.format(new Date(value)).replace(',', ' às')
}

export function formatShortDateTime(value: string | Date | null | undefined): string {
  if (!value) return '—'
  return shortDateTime.format(new Date(value)).replace(',', ' ·')
}

export function formatPackageNumber(n: number): string {
  return `#${String(n).padStart(4, '0')}`
}

export function formatRelative(value: string | Date, now: Date = new Date()): string {
  const diffMs = now.getTime() - new Date(value).getTime()
  const min = Math.round(diffMs / 60000)
  if (min < 1) return 'agora'
  if (min < 60) return `há ${min} min`
  const h = Math.round(min / 60)
  if (h < 24) return `há ${h} h`
  const d = Math.round(h / 24)
  return d === 1 ? 'há 1 dia' : `há ${d} dias`
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  const first = parts[0]!.charAt(0)
  const last = parts.length > 1 ? parts[parts.length - 1]!.charAt(0) : ''
  return (first + last).toUpperCase()
}

export function unitLabel(building: string | null | undefined, unit: string | null | undefined): string {
  if (!unit) return '—'
  return building ? `${building} · ${unit}` : unit
}
