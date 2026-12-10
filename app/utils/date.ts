const dateTimeFormatter = new Intl.DateTimeFormat('en-KE', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Africa/Nairobi',
})

const dateFormatter = new Intl.DateTimeFormat('en-KE', {
  dateStyle: 'medium',
  timeZone: 'Africa/Nairobi',
})

function parseDate(value: string | null | undefined): Date | null {
  if (!value) return null
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

/** Absolute Nairobi time, e.g. `6 Dec 2026, 18:07`. */
export function formatDateTime(value: string | null | undefined): string {
  const date = parseDate(value)
  return date ? dateTimeFormatter.format(date) : '—'
}

/** Absolute Nairobi date, e.g. `6 Dec 2026`. */
export function formatDate(value: string | null | undefined): string {
  const date = parseDate(value)
  return date ? dateFormatter.format(date) : '—'
}
