/**
 * Money is stored and transported as integer minor units. Formatting is
 * deterministic so the SSR HTML and the hydrated client always agree.
 */
export function formatMoney(minor: number, currency = 'KES'): string {
  const value = Number.isFinite(minor) ? Math.trunc(minor) : 0
  const negative = value < 0
  const absolute = Math.abs(value)
  const major = Math.floor(absolute / 100)
  const cents = absolute % 100
  const grouped = String(major).replace(/\B(?=(\d{3})+(?!\d))/g, ',')
  const symbol = currency === 'KES' ? 'KSh' : currency

  return `${negative ? '-' : ''}${symbol} ${grouped}.${String(cents).padStart(2, '0')}`
}

/** Convert whole shillings used in the URL back to minor units. */
export function shillingsToMinor(shillings: number): number | null {
  if (!Number.isInteger(shillings) || shillings < 0) return null

  const minor = shillings * 100
  return Number.isSafeInteger(minor) ? minor : null
}
