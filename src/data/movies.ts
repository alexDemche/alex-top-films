import type { Movie, WatchItem } from '@/entities/movie'
import moviesData from './movies.json'
import watchlistData from './watchlist.json'

/** Validated in CI (npm run validate) — the casts are safe at runtime. */
export const movies = moviesData as Movie[]
export const watchlist = watchlistData as WatchItem[]
