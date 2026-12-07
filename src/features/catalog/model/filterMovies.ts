import { kindOf, type Genre, type Movie } from '@/entities/movie'
import type { CatalogFilters, SortKey } from './filters'

const decadeOf = (year: number) => Math.floor(year / 10) * 10

function normalize(text: string): string {
  return text
    .toLocaleLowerCase()
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
}

function compare(sort: SortKey, locale: string): (a: Movie, b: Movie) => number {
  switch (sort) {
    case 'imdb':
      return (a, b) => (b.imdbRating ?? -1) - (a.imdbRating ?? -1) || b.rating - a.rating
    case 'added':
      return (a, b) => (b.addedAt ?? '').localeCompare(a.addedAt ?? '') || b.id - a.id
    case 'year-desc':
      return (a, b) => b.year - a.year || b.rating - a.rating
    case 'year-asc':
      return (a, b) => a.year - b.year || b.rating - a.rating
    case 'title':
      return (a, b) => a.title.localeCompare(b.title, locale)
    case 'rating':
      return (a, b) => b.rating - a.rating || (b.imdbRating ?? 0) - (a.imdbRating ?? 0)
  }
}

export function filterMovies(
  movies: readonly Movie[],
  filters: CatalogFilters,
  locale = 'uk',
): Movie[] {
  const query = normalize(filters.q.trim())

  const list = movies.filter((m) => {
    if (filters.type && kindOf(m) !== filters.type) return false
    if (filters.genre && !m.genres.includes(filters.genre)) return false
    if (filters.decade !== null && decadeOf(m.year) !== filters.decade) return false
    if (query) {
      const haystack = normalize(`${m.title} ${m.originalTitle} ${m.director}`)
      if (!haystack.includes(query)) return false
    }
    return true
  })

  if (filters.top !== null) {
    return list.sort(compare('rating', locale)).slice(0, filters.top)
  }
  return list.sort(compare(filters.sort, locale))
}

export interface CatalogFacets {
  genres: Array<{ genre: Genre; count: number }>
  decades: Array<{ decade: number; count: number }>
}

export function getFacets(movies: readonly Movie[]): CatalogFacets {
  const genres = new Map<Genre, number>()
  const decades = new Map<number, number>()
  for (const m of movies) {
    for (const g of m.genres) genres.set(g, (genres.get(g) ?? 0) + 1)
    const d = decadeOf(m.year)
    decades.set(d, (decades.get(d) ?? 0) + 1)
  }
  return {
    genres: [...genres]
      .map(([genre, count]) => ({ genre, count }))
      .sort((a, b) => b.count - a.count),
    decades: [...decades]
      .map(([decade, count]) => ({ decade, count }))
      .sort((a, b) => a.decade - b.decade),
  }
}

export interface CatalogStats {
  total: number
  movies: number
  series: number
  cartoons: number
  averageRating: number
}

export function getStats(movies: readonly Movie[]): CatalogStats {
  const count = (kind: ReturnType<typeof kindOf>) => movies.filter((m) => kindOf(m) === kind).length
  const sum = movies.reduce((acc, m) => acc + m.rating, 0)
  return {
    total: movies.length,
    movies: count('movie'),
    series: count('series'),
    cartoons: count('cartoon'),
    averageRating: movies.length ? sum / movies.length : 0,
  }
}
