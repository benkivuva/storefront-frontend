import { describe, expect, it } from 'vitest'
import { isValidPhone, normalizePhone } from '~/utils/phone'

describe('phone numbers', () => {
  it('normalizes local Kenyan formats to E.164', () => {
    expect(normalizePhone('0712 345 678')).toBe('+254712345678')
    expect(normalizePhone('254712345678')).toBe('+254712345678')
    expect(normalizePhone('+254 712-345-678')).toBe('+254712345678')
  })

  it('leaves an already international number intact', () => {
    expect(normalizePhone('+254712345678')).toBe('+254712345678')
    expect(normalizePhone('+447700900123')).toBe('+447700900123')
  })

  it('validates E.164 numbers', () => {
    expect(isValidPhone('0712345678')).toBe(true)
    expect(isValidPhone('+254712345678')).toBe(true)
    expect(isValidPhone('123')).toBe(false)
    expect(isValidPhone('+0123456789')).toBe(false)
  })
})
