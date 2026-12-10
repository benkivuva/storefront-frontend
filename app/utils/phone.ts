/**
 * Normalize a phone number typed by a shopper into E.164.
 *
 * Local Kenyan numbers (`0712…`) become `+254712…`; a leading `254` gains the
 * `+`; everything else is returned compacted so the validator can reject it.
 */
export function normalizePhone(value: string): string {
  const compact = value.replace(/[\s()-]/g, '')

  if (/^0\d{9}$/.test(compact)) {
    return `+254${compact.slice(1)}`
  }

  if (/^254\d{9}$/.test(compact)) {
    return `+${compact}`
  }

  return compact
}

export function isValidPhone(value: string): boolean {
  return /^\+[1-9]\d{7,14}$/.test(normalizePhone(value))
}
