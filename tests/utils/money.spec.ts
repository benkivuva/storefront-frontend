import { describe, expect, it } from 'vitest'
import { formatMoney, shillingsToMinor } from '~/utils/money'

describe('formatMoney', () => {
  it('formats integer minor units as KSh with grouped major units', () => {
    expect(formatMoney(123_400)).toBe('KSh 1,234.00')
    expect(formatMoney(0)).toBe('KSh 0.00')
    expect(formatMoney(9)).toBe('KSh 0.09')
    expect(formatMoney(6_500_000)).toBe('KSh 65,000.00')
  })

  it('handles negative values and non-KES currencies', () => {
    expect(formatMoney(-1_234)).toBe('-KSh 12.34')
    expect(formatMoney(1_234, 'USD')).toBe('USD 12.34')
  })

  it('never emits floating point artifacts', () => {
    expect(formatMoney(21600)).toBe('KSh 216.00')
    expect(formatMoney(10.9)).toBe('KSh 0.10')
  })
})

describe('shillingsToMinor', () => {
  it('converts whole shillings to minor units', () => {
    expect(shillingsToMinor(0)).toBe(0)
    expect(shillingsToMinor(150)).toBe(15_000)
  })

  it('rejects fractional, negative, and unsafe values', () => {
    expect(shillingsToMinor(1.5)).toBeNull()
    expect(shillingsToMinor(-1)).toBeNull()
    expect(shillingsToMinor(Number.MAX_SAFE_INTEGER)).toBeNull()
  })
})
