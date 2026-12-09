export interface HighlightSegment {
  text: string
  match: boolean
}

/**
 * Split text into alternating unmatched/matched segments for a case-insensitive
 * search term. Matching is literal (no regex), so product names containing
 * punctuation are safe. Empty queries produce a single unmatched segment.
 */
export function highlightSegments(
  text: string,
  query: string,
): HighlightSegment[] {
  const term = query.trim()
  if (!term) return [{ text, match: false }]

  const haystack = text.toLowerCase()
  const needle = term.toLowerCase()
  const segments: HighlightSegment[] = []

  let cursor = 0
  let index = haystack.indexOf(needle)

  while (index !== -1) {
    if (index > cursor) {
      segments.push({ text: text.slice(cursor, index), match: false })
    }

    segments.push({
      text: text.slice(index, index + term.length),
      match: true,
    })

    cursor = index + term.length
    index = haystack.indexOf(needle, cursor)
  }

  if (cursor < text.length) {
    segments.push({ text: text.slice(cursor), match: false })
  }

  return segments
}
