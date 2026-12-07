import type { ExecuteDeps } from './execute.ts'
import { TmdbClient, fetchImdbRating } from './tmdb.ts'

export const SITE_URL = 'https://alexdemche.github.io/alex-top-films/'

export function createDeps(env: { TMDB_API_KEY?: string; OMDB_API_KEY?: string }): ExecuteDeps {
  const tmdb = env.TMDB_API_KEY ? new TmdbClient(env.TMDB_API_KEY) : null
  const omdbKey = env.OMDB_API_KEY
  return {
    catalog: tmdb,
    ...(omdbKey && { imdbRating: (imdbId: string) => fetchImdbRating(imdbId, omdbKey) }),
    today: new Date().toISOString().slice(0, 10),
    siteUrl: SITE_URL,
  }
}
