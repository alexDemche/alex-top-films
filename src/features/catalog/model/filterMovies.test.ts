import { describe, expect, it } from 'vitest'
import type { Movie } from '@/entities/movie'
import { DEFAULT_FILTERS, parseFilters, writeFilters, type CatalogFilters } from './filters'
import { filterMovies, getFacets, getStats } from './filterMovies'

const movie = (overrides: Partial<Movie>): Movie => ({
  id: 1,
  mediaType: 'movie',
  title: 'Фільм',
  originalTitle: 'Film',
  year: 2000,
  director: 'Someone',
  genres: ['Drama'],
  rating: 8,
  poster: '/p.jpg',
  ...overrides,
})

const MOVIES: Movie[] = [
  movie({
    id: 1,
    title: 'Інтерстеллар',
    originalTitle: 'Interstellar',
    year: 2014,
    director: 'Christopher Nolan',
    genres: ['Sci-Fi', 'Drama'],
    rating: 9,
    imdbRating: 8.7,
  }),
  movie({
    id: 2,
    title: 'Загублені',
    originalTitle: 'Lost',
    mediaType: 'series',
    year: 2004,
    genres: ['Mystery'],
    rating: 9.5,
    imdbRating: 8.3,
    addedAt: '2026-01-01',
  }),
  movie({
    id: 3,
    title: 'Амелі',
    originalTitle: 'Amélie',
    year: 2001,
    genres: ['Comedy', 'Romance'],
    rating: 7,
    addedAt: '2026-02-01',
  }),
  movie({
    id: 4,
    title: 'Чужий',
    originalTitle: 'Alien',
    year: 1979,
    genres: ['Sci-Fi', 'Horror'],
    rating: 8.9,
    imdbRating: 8.5,
  }),
]

const run = (f: Partial<CatalogFilters>) =>
  filterMovies(MOVIES, { ...DEFAULT_FILTERS, ...f }).map((m) => m.id)

describe('filterMovies', () => {
  it('sorts by my rating by default', () => {
    expect(run({})).toEqual([2, 1, 4, 3])
  })

  it('searches title, original title and director, ignoring case and diacritics', () => {
    expect(run({ q: 'nolan' })).toEqual([1])
    expect(run({ q: 'amelie' })).toEqual([3])
    expect(run({ q: 'ЧУЖ' })).toEqual([4])
  })

  it('filters by type, genre and decade', () => {
    expect(run({ type: 'series' })).toEqual([2])
    expect(run({ genre: 'Sci-Fi' })).toEqual([1, 4])
    expect(run({ decade: 2000 })).toEqual([2, 3])
  })

  it('top N always uses my rating, ignoring sort', () => {
    expect(run({ top: 10, sort: 'year-asc' })).toEqual([2, 1, 4, 3])
    expect(filterMovies(MOVIES, { ...DEFAULT_FILTERS, top: 10 }).length).toBe(4)
  })

  it('supports the other sort modes', () => {
    expect(run({ sort: 'year-asc' })).toEqual([4, 3, 2, 1])
    expect(run({ sort: 'imdb' })).toEqual([1, 4, 2, 3])
    expect(run({ sort: 'added' })).toEqual([3, 2, 4, 1])
  })

  it('does not mutate the input', () => {
    const copy = [...MOVIES]
    run({ sort: 'title' })
    expect(MOVIES).toEqual(copy)
  })
})

describe('facets and stats', () => {
  it('counts genres and decades', () => {
    const facets = getFacets(MOVIES)
    expect(facets.genres[0]).toEqual({ genre: 'Sci-Fi', count: 2 })
    expect(facets.decades.map((d) => d.decade)).toEqual([1970, 2000, 2010])
  })

  it('computes stats', () => {
    expect(getStats(MOVIES)).toEqual({ total: 4, movies: 3, series: 1, averageRating: 8.6 })
  })
})

describe('URL filters', () => {
  it('round-trips and omits defaults', () => {
    const params = new URLSearchParams('film=3')
    writeFilters(params, { ...DEFAULT_FILTERS, q: 'nolan', genre: 'Drama', decade: 1990 })
    expect(params.toString()).toBe('film=3&q=nolan&genre=Drama&decade=1990')
    expect(parseFilters(params)).toEqual({
      ...DEFAULT_FILTERS,
      q: 'nolan',
      genre: 'Drama',
      decade: 1990,
    })
  })

  it('ignores invalid values', () => {
    expect(
      parseFilters(new URLSearchParams('type=x&genre=Nope&decade=1995&top=7&sort=zzz')),
    ).toEqual(DEFAULT_FILTERS)
  })
})
