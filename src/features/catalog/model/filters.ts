import { GENRES, type Genre, type MediaType } from '@/entities/movie'

export const SORT_KEYS = ['rating', 'imdb', 'added', 'year-desc', 'year-asc', 'title'] as const
export type SortKey = (typeof SORT_KEYS)[number]

export const TOP_LIMITS = [10, 25, 50, 100] as const

export interface CatalogFilters {
  q: string
  type: MediaType | null
  genre: Genre | null
  decade: number | null
  top: number | null
  sort: SortKey
}

export const DEFAULT_FILTERS: CatalogFilters = {
  q: '',
  type: null,
  genre: null,
  decade: null,
  top: null,
  sort: 'rating',
}

const includes = <T extends string>(list: readonly T[], value: string | null): value is T =>
  value !== null && (list as readonly string[]).includes(value)

function toInt(value: string | null): number | null {
  if (!value) return null
  const n = Number.parseInt(value, 10)
  return Number.isFinite(n) ? n : null
}

export function parseFilters(params: URLSearchParams): CatalogFilters {
  const type = params.get('type')
  const genre = params.get('genre')
  const sort = params.get('sort')
  const decade = toInt(params.get('decade'))
  const top = toInt(params.get('top'))
  return {
    q: params.get('q') ?? '',
    type: type === 'movie' || type === 'series' ? type : null,
    genre: includes(GENRES, genre) ? genre : null,
    decade: decade !== null && decade % 10 === 0 ? decade : null,
    top: top !== null && (TOP_LIMITS as readonly number[]).includes(top) ? top : null,
    sort: includes(SORT_KEYS, sort) ? sort : DEFAULT_FILTERS.sort,
  }
}

/** Writes filters to params, omitting defaults so URLs stay short. */
export function writeFilters(params: URLSearchParams, filters: CatalogFilters): void {
  const entries: Record<string, string | null> = {
    q: filters.q.trim() || null,
    type: filters.type,
    genre: filters.genre,
    decade: filters.decade === null ? null : String(filters.decade),
    top: filters.top === null ? null : String(filters.top),
    sort: filters.sort === DEFAULT_FILTERS.sort ? null : filters.sort,
  }
  for (const [key, value] of Object.entries(entries)) {
    if (value) params.set(key, value)
    else params.delete(key)
  }
}

export function hasActiveFilters(filters: CatalogFilters): boolean {
  return (
    filters.q.trim() !== '' ||
    filters.type !== null ||
    filters.genre !== null ||
    filters.decade !== null ||
    filters.top !== null ||
    filters.sort !== DEFAULT_FILTERS.sort
  )
}
