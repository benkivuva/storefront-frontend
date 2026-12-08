const fallback = '/'

export function safeRedirectPath(value: unknown, initial = fallback): string {
  if (typeof value !== 'string') return initial

  const path = value.trim()
  if (!path.startsWith('/')) return initial
  if (path.startsWith('//') || path.startsWith('/\\')) return initial

  const hasControlCharacter = [...path].some((character) => {
    const code = character.charCodeAt(0)
    return code < 32 || code === 127
  })

  if (hasControlCharacter) return initial

  return path
}
