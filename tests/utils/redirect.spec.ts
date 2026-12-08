import { describe, expect, it } from 'vitest'
import { safeRedirectPath } from '~/utils/redirect'

describe('safeRedirectPath', () => {
  it('accepts same-origin absolute paths', () => {
    expect(safeRedirectPath('/account')).toBe('/account')
    expect(safeRedirectPath('/account?tab=orders')).toBe('/account?tab=orders')
    expect(safeRedirectPath('  /cart  ')).toBe('/cart')
  })

  it('rejects external and protocol-relative targets', () => {
    expect(safeRedirectPath('https://evil.example')).toBe('/')
    expect(safeRedirectPath('//evil.example')).toBe('/')
    expect(safeRedirectPath('/\\evil.example')).toBe('/')
    expect(safeRedirectPath('javascript:alert(1)')).toBe('/')
  })

  it('rejects control characters and non-strings', () => {
    expect(safeRedirectPath('/acc\nount')).toBe('/')
    expect(safeRedirectPath('/account\u0000')).toBe('/')
    expect(safeRedirectPath(undefined)).toBe('/')
    expect(safeRedirectPath(42)).toBe('/')
  })

  it('uses the provided fallback', () => {
    expect(safeRedirectPath('//evil.example', '/account')).toBe('/account')
  })
})
