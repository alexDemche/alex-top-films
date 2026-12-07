import { describe, expect, it } from 'vitest'
import type { Movie, WatchItem } from '../../src/entities/movie/types.ts'
import { execute, type ExecuteDeps } from './execute.ts'
import { validateMovies, validateWatchlist, type Library } from './movies-store.ts'
import { parseMessage } from './parse-message.ts'
import type { TmdbMovie } from './tmdb.ts'

const alien: Movie = {
  id: 1,
  mediaType: 'movie',
  title: 'Чужий',
  originalTitle: 'Alien',
  year: 1979,
  director: 'Ridley Scott',
  genres: ['Sci-Fi', 'Horror'],
  rating: 8.9,
  poster: '/alien.jpg',
}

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

const queued: WatchItem = { ...interstellar, id: 3, note: 'радили друзі', addedAt: '2026-01-01' }

const library = (watchlist: WatchItem[] = []): Library => ({ movies: [alien], watchlist })

const deps = (found: TmdbMovie | null = interstellar): ExecuteDeps => ({
  catalog: {
    resolve: async () => (found ? { type: 'movie', id: found.tmdbId ?? 1 } : null),
    details: async () => found as TmdbMovie,
  },
  imdbRating: async () => 8.7,
  today: '2026-12-07',
  siteUrl: 'https://example.com/',
})

const run = (text: string, lib = library(), d = deps()) => execute(parseMessage(text), lib, d)

const expectValid = ({ movies, watchlist }: Library) => {
  expect(() => validateMovies(movies)).not.toThrow()
  expect(() => validateWatchlist(watchlist)).not.toThrow()
}

describe('execute: watched', () => {
  it('adds a movie enriched from TMDB', async () => {
    const result = await run('Інтерстеллар 9.5 — космос')
    expect(result.library.movies.at(-1)).toMatchObject({
      id: 2,
      rating: 9.5,
      note: 'космос',
      imdbRating: 8.7,
      addedAt: '2026-12-07',
      accent: '#6b8cce',
    })
    expectValid(result.library)
    expect(result.change).toBe('add #2 Interstellar (2014)')
    expect(result.reply).toContain('?film=2')
  })

  it('takes a watched title off the watch-later list', async () => {
    const result = await run('Інтерстеллар 9', library([queued]))
    expect(result.library.watchlist).toEqual([])
    expect(result.reply).toContain('прибрав його зі списку «потім»')
  })

  it('refuses duplicates', async () => {
    const result = await run(
      'Alien 9',
      library(),
      deps({ ...interstellar, originalTitle: 'Alien', year: 1979 }),
    )
    expect(result.change).toBeUndefined()
    expect(result.reply).toContain('/rate 1 9')
  })

  it('reports when nothing is found', async () => {
    expect((await run('Asdfgh 7', library(), deps(null))).change).toBeUndefined()
  })

  it('rates, annotates and removes', async () => {
    expect((await run('/rate 1 9.1')).library.movies[0]?.rating).toBe(9.1)
    expect((await run('/note 1 класика')).library.movies[0]?.note).toBe('класика')
    const ask = await run('/remove 1', library([{ ...queued, id: 1 }]))
    expect(ask.change).toBeUndefined()
    expect(ask.reply).toContain('/remove 1 так')
    expect(ask.reply).toContain('/unlater 1')
    expect((await run('/remove 1 так')).library.movies).toEqual([])
    expect((await run('/remove 99')).change).toBeUndefined()
  })
})

describe('execute: cartoons', () => {
  it('adds the Animation genre when the message says "мультик"', async () => {
    const result = await run('мультик Інтерстеллар 9')
    expect(result.library.movies.at(-1)?.genres).toEqual(['Animation', 'Sci-Fi', 'Drama'])
    expect(result.reply).toContain('Додав мультфільм')
  })
})

describe('execute: watch later', () => {
  it('saves a title for later without a rating', async () => {
    const result = await run('потім Інтерстеллар — радили друзі')
    const item = result.library.watchlist[0]
    expect(item).toMatchObject({
      id: 1,
      note: 'радили друзі',
      imdbRating: 8.7,
      addedAt: '2026-12-07',
    })
    expect(item && 'rating' in item).toBe(false)
    expect(result.library.movies).toEqual([alien])
    expectValid(result.library)
    expect(result.reply).toContain('«Інтерстеллар 9»')
  })

  it('refuses titles already watched or already queued', async () => {
    const watched = await run(
      'потім Alien',
      library(),
      deps({ ...interstellar, originalTitle: 'Alien', year: 1979 }),
    )
    expect(watched.reply).toContain('уже є в переглянутих')
    const again = await run('потім Інтерстеллар', library([queued]))
    expect(again.change).toBeUndefined()
  })

  it('/find spells out commands for each list, since their numbers differ', async () => {
    const lib: Library = { movies: [alien], watchlist: [{ ...queued, id: 1, title: 'Чужі' }] }
    const { reply } = await run('/find чуж', lib)
    expect(reply).toContain('/rate 1 8.9 · видалити: /remove 1')
    expect(reply).toContain('/seen 1 9 · прибрати: /unlater 1')
  })

  it('moves an item to watched with /seen', async () => {
    const result = await run('/seen 3 9.5 — шедевр', library([queued]))
    expect(result.library.watchlist).toEqual([])
    expect(result.library.movies.at(-1)).toMatchObject({
      id: 2,
      rating: 9.5,
      note: 'шедевр',
      addedAt: '2026-12-07',
    })
    expectValid(result.library)
  })

  it('drops the "why" note when moving without a new one', async () => {
    const result = await run('/seen 3 8', library([queued]))
    expect(result.library.movies.at(-1)?.note).toBeUndefined()
  })

  it('lists and removes watch-later items', async () => {
    expect((await run('/later', library([queued]))).reply).toContain('👀 #3 Інтерстеллар')
    expect((await run('/later')).reply).toContain('порожній')
    expect((await run('/unlater 3', library([queued]))).library.watchlist).toEqual([])
    expect((await run('/unlater 9', library([queued]))).change).toBeUndefined()
  })
})
