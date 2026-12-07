import { readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { MoviesSchema } from '../../src/entities/movie/schema.ts'
import type { Movie } from '../../src/entities/movie/types.ts'

export const DATA_PATH = fileURLToPath(new URL('../../src/data/movies.json', import.meta.url))

const KEY_ORDER: Array<keyof Movie> = [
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
]

function orderKeys(movie: Movie): Movie {
  const ordered: Record<string, unknown> = {}
  for (const key of KEY_ORDER) if (movie[key] !== undefined) ordered[key] = movie[key]
  return ordered as unknown as Movie
}

export function validateMovies(data: unknown): Movie[] {
  const result = MoviesSchema.safeParse(data)
  if (!result.success) {
    const issues = result.error.issues
      .map((i) => `  • [${i.path.join('.')}] ${i.message}`)
      .join('\n')
    throw new Error(`movies.json is invalid:\n${issues}`)
  }
  return result.data
}

export async function readMovies(path = DATA_PATH): Promise<Movie[]> {
  return validateMovies(JSON.parse(await readFile(path, 'utf8')))
}

export async function writeMovies(movies: Movie[], path = DATA_PATH): Promise<void> {
  const valid = validateMovies(movies)
  const sorted = [...valid].sort((a, b) => a.id - b.id).map(orderKeys)
  await writeFile(path, `${JSON.stringify(sorted, null, 2)}\n`)
}

export function nextId(movies: readonly Movie[]): number {
  return movies.reduce((max, m) => Math.max(max, m.id), 0) + 1
}
