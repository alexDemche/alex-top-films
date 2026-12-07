import { readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import type { z } from 'zod'
import { MoviesSchema, WatchlistSchema } from '../../src/entities/movie/schema.ts'
import type { Movie, WatchItem } from '../../src/entities/movie/types.ts'

const dataPath = (name: string) => fileURLToPath(new URL(`../../src/data/${name}`, import.meta.url))
export const DATA_PATH = dataPath('movies.json')
export const WATCHLIST_PATH = dataPath('watchlist.json')

/** Everything the bot and CLI can change. */
export interface Library {
  movies: Movie[]
  watchlist: WatchItem[]
}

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

const readJson = async (path: string) => JSON.parse(await readFile(path, 'utf8')) as unknown

async function writeJson(path: string, items: ReadonlyArray<{ id: number }>) {
  const sorted = [...items].sort((a, b) => a.id - b.id).map(orderKeys)
  await writeFile(path, `${JSON.stringify(sorted, null, 2)}\n`)
}

export async function readMovies(path = DATA_PATH): Promise<Movie[]> {
  return validateMovies(await readJson(path))
}

export async function writeMovies(movies: Movie[], path = DATA_PATH): Promise<void> {
  await writeJson(path, validateMovies(movies))
}

export async function readLibrary(): Promise<Library> {
  return {
    movies: await readMovies(),
    watchlist: validateWatchlist(await readJson(WATCHLIST_PATH)),
  }
}

export async function writeLibrary(library: Library): Promise<void> {
  await writeMovies(library.movies)
  await writeJson(WATCHLIST_PATH, validateWatchlist(library.watchlist))
}

export function nextId(items: ReadonlyArray<{ id: number }>): number {
  return items.reduce((max, m) => Math.max(max, m.id), 0) + 1
}
