import { readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import type { Movie } from '../../src/entities/movie/types.ts'
import {
  LIBRARY_FILES,
  parseLibrary,
  serializeItems,
  serializeLibrary,
  validateMovies,
  type Library,
} from './library.ts'

export { nextId, validateMovies, validateWatchlist, type Library } from './library.ts'

const repoPath = (file: string) => fileURLToPath(new URL(`../../${file}`, import.meta.url))
export const DATA_PATH = repoPath(LIBRARY_FILES.movies)
export const WATCHLIST_PATH = repoPath(LIBRARY_FILES.watchlist)

export async function readMovies(path = DATA_PATH): Promise<Movie[]> {
  return validateMovies(JSON.parse(await readFile(path, 'utf8')))
}

export async function writeMovies(movies: Movie[], path = DATA_PATH): Promise<void> {
  await writeFile(path, serializeItems(validateMovies(movies)))
}

export async function readLibrary(): Promise<Library> {
  return parseLibrary({
    movies: await readFile(DATA_PATH, 'utf8'),
    watchlist: await readFile(WATCHLIST_PATH, 'utf8'),
  })
}

export async function writeLibrary(library: Library): Promise<void> {
  const files = serializeLibrary(library)
  await writeFile(DATA_PATH, files.movies)
  await writeFile(WATCHLIST_PATH, files.watchlist)
}
