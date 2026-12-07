import { describe, expect, it } from 'vitest'
import type { Movie } from '../../src/entities/movie/types.ts'
import { validateMovies } from './movies-store.ts'
import { execute, type ExecuteDeps } from './execute.ts'
import { parseMessage } from './parse-message.ts'
import type { TmdbMovie } from './tmdb.ts'

const existing: Movie[] = [
  {
    id: 1,
    mediaType: 'movie',
    title: 'Чужий',
    originalTitle: 'Alien',
    year: 1979,
    director: 'Ridley Scott',
    genres: ['Sci-Fi', 'Horror'],
    rating: 8.9,
    poster: '/alien.jpg',
  },
]

const interstellar: TmdbMovie = {
  mediaType: 'movie',
  title: 'Інтерстеллар',
  originalTitle: 'Interstellar',
  year: 2014,
  director: 'Christopher Nolan',
  genres: ['Sci-Fi', 'Drama'],
  poster: '/i.jpg',
  tmdbId: 157336,
  imdbId: 'tt0816692',
}

const deps = (found: TmdbMovie | null = interstellar): ExecuteDeps => ({
  catalog: {
    resolve: async () => (found ? { type: 'movie', id: found.tmdbId ?? 1 } : null),
    details: async () => found as TmdbMovie,
  },
  imdbRating: async () => 8.7,
  today: '2026-12-07',
  siteUrl: 'https://example.com/',
})

const run = (text: string, d = deps()) => execute(parseMessage(text), existing, d)

describe('execute', () => {
  it('adds a movie enriched from TMDB with a valid schema', async () => {
    const result = await run('Інтерстеллар 9.5 — космос')
    const added = result.movies.at(-1)
    expect(added).toMatchObject({
      id: 2,
      rating: 9.5,
      note: 'космос',
      imdbRating: 8.7,
      addedAt: '2026-12-07',
      accent: '#6b8cce',
    })
    expect(() => validateMovies(result.movies)).not.toThrow()
    expect(result.change).toBe('add #2 Interstellar (2014)')
    expect(result.reply).toContain('?film=2')
  })

  it('refuses duplicates', async () => {
    const result = await run(
      'Alien 9',
      deps({ ...interstellar, originalTitle: 'Alien', year: 1979 }),
    )
    expect(result.movies).toBe(existing)
    expect(result.change).toBeUndefined()
    expect(result.reply).toContain('/rate 1 9')
  })

  it('reports when nothing is found', async () => {
    const result = await run('Asdfgh 7', deps(null))
    expect(result.change).toBeUndefined()
  })

  it('rates, annotates and removes', async () => {
    expect((await run('/rate 1 9.1')).movies[0]?.rating).toBe(9.1)
    expect((await run('/note 1 класика')).movies[0]?.note).toBe('класика')
    expect((await run('/remove 1')).movies).toEqual([])
    expect((await run('/remove 99')).change).toBeUndefined()
  })
})
