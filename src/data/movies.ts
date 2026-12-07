import type { Movie } from '@/entities/movie'
import data from './movies.json'

/** Validated in CI (npm run validate) — the cast is safe at runtime. */
export const movies = data as Movie[]
