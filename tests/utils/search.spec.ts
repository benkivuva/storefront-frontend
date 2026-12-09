import { describe, expect, it } from 'vitest'
import { highlightSegments } from '~/utils/search'

describe('highlightSegments', () => {
  it('returns a single unmatched segment when there is no query', () => {
    expect(highlightSegments('Panadol Extra', '')).toEqual([
      { text: 'Panadol Extra', match: false },
    ])
    expect(highlightSegments('Panadol Extra', '   ')).toEqual([
      { text: 'Panadol Extra', match: false },
    ])
  })

  it('matches case-insensitively and preserves the original casing', () => {
    expect(highlightSegments('Panadol Extra', 'pana')).toEqual([
      { text: 'Pana', match: true },
      { text: 'dol Extra', match: false },
    ])
  })

  it('marks every occurrence of the term', () => {
    expect(highlightSegments('Towel and towel', 'towel')).toEqual([
      { text: 'Towel', match: true },
      { text: ' and ', match: false },
      { text: 'towel', match: true },
    ])
  })

  it('treats punctuation literally instead of as a pattern', () => {
    expect(highlightSegments('a.b aXb', 'a.b')).toEqual([
      { text: 'a.b', match: true },
      { text: ' aXb', match: false },
    ])
  })

  it('returns the text unchanged when nothing matches', () => {
    expect(highlightSegments('Aster Notebook', 'pana')).toEqual([
      { text: 'Aster Notebook', match: false },
    ])
  })
})
