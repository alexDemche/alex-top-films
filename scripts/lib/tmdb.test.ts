import { describe, expect, it } from 'vitest'
import { pickBest, type SearchResult } from './tmdb.ts'

const r = (id: number, name: string, original: string, votes: number): SearchResult => ({
  id,
  name,
  original_name: original,
  vote_count: votes,
})

describe('pickBest', () => {
  const results = [
    r(2883, 'Темні тіні', 'Dark Shadows', 101),
    r(70523, 'Dark', 'Dark', 8048),
    r(1, 'Темна матерія', 'Dark Matter', 906),
  ]

  it('prefers an exact title match', () => {
    expect(pickBest(results, 'dark')?.id).toBe(70523)
    expect(pickBest(results, 'Темні тіні')?.id).toBe(2883)
  })

  it('falls back to the most-voted result', () => {
    expect(pickBest(results, 'dark s')?.id).toBe(70523)
  })
})
