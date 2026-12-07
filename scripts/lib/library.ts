/**
 * Runtime-agnostic library helpers (Node scripts and the Cloudflare Worker).
 * No Node APIs here — file/GitHub I/O lives in movies-store.ts / worker.
 */
import type { z } from 'zod'
import { MoviesSchema, WatchlistSchema } from '../../src/entities/movie/schema.ts'
import type { Movie, WatchItem } from '../../src/entities/movie/types.ts'

/** Everything the bot and CLI can change. */
export interface Library {
  movies: Movie[]
  watchlist: WatchItem[]
}

export const LIBRARY_FILES = {
  movies: 'src/data/movies.json',
  watchlist: 'src/data/watchlist.json',
} as const

const KEY_ORDER = [
  'id',
  'mediaType',
  'title',
  'originalTitle',
  'year',
  'director',
  'genres',
  'rating',
  'imdbRating',
  'note',
  'poster',
  'backdrop',
  'overview',
  'tmdbId',
  'imdbId',
  'accent',
  'addedAt',
] as const

function orderKeys<T extends object>(item: T): T {
  const source = item as Record<string, unknown>
  const ordered: Record<string, unknown> = {}
  for (const key of KEY_ORDER) if (source[key] !== undefined) ordered[key] = source[key]
  return ordered as T
}

function validate<T>(schema: z.ZodType<T>, data: unknown, file: string): T {
  const result = schema.safeParse(data)
  if (!result.success) {
    const issues = result.error.issues
      .map((i) => `  • [${i.path.join('.')}] ${i.message}`)
      .join('\n')
    throw new Error(`${file} is invalid:\n${issues}`)
  }
  return result.data
}

export const validateMovies = (data: unknown) => validate(MoviesSchema, data, 'movies.json')
export const validateWatchlist = (data: unknown) =>
  validate(WatchlistSchema, data, 'watchlist.json')

/** Canonical file content: sorted by id, stable key order, 2-space JSON. */
export function serializeItems(items: ReadonlyArray<{ id: number }>): string {
  const sorted = [...items].sort((a, b) => a.id - b.id).map(orderKeys)
  return `${JSON.stringify(sorted, null, 2)}\n`
}

export function parseLibrary(files: { movies: string; watchlist: string }): Library {
  return {
    movies: validateMovies(JSON.parse(files.movies)),
    watchlist: validateWatchlist(JSON.parse(files.watchlist)),
  }
}

/** Validates and returns the file contents to write. */
export function serializeLibrary(library: Library): { movies: string; watchlist: string } {
  return {
    movies: serializeItems(validateMovies(library.movies)),
    watchlist: serializeItems(validateWatchlist(library.watchlist)),
  }
}

export function nextId(items: ReadonlyArray<{ id: number }>): number {
  return items.reduce((max, m) => Math.max(max, m.id), 0) + 1
}
