/**
 * Backfills TMDB-only fields (tmdbId, imdbId, backdrop, overview) for entries
 * that lack them. Never touches titles, posters, ratings or notes.
 *
 *   npm run enrich            # preview
 *   npm run enrich -- --write # save
 */
import { readLibrary, writeLibrary } from './lib/movies-store.ts'
import { TmdbClient } from './lib/tmdb.ts'
import type { WatchItem } from '../src/entities/movie/types.ts'

const key = process.env.TMDB_API_KEY
if (!key) {
  console.error('TMDB_API_KEY is required')
  process.exit(1)
}

const write = process.argv.includes('--write')
const tmdb = new TmdbClient(key)
const library = await readLibrary()
const skipped: string[] = []
let updated = 0

async function enrich<T extends WatchItem>(item: T): Promise<T> {
  if (item.tmdbId && item.backdrop) return item
  const label = `#${item.id} ${item.originalTitle} (${item.year})`
  const ref = item.tmdbId
    ? { type: item.mediaType === 'series' ? ('tv' as const) : ('movie' as const), id: item.tmdbId }
    : await tmdb.resolve({ query: item.originalTitle, year: item.year, mediaType: item.mediaType })
  if (!ref) {
    skipped.push(`${label}: not found`)
    return item
  }
  const found = await tmdb.details(ref)
  // Guard against wrong matches: same title year ±1 (series: first season may differ more).
  const tolerance = item.mediaType === 'series' ? 3 : 1
  if (Math.abs(found.year - item.year) > tolerance) {
    skipped.push(`${label}: matched "${found.originalTitle}" (${found.year}) — year mismatch`)
    return item
  }
  updated++
  console.log(
    `✓ ${label} → tmdb ${ref.type}/${found.tmdbId} "${found.originalTitle}" (${found.year})`,
  )
  return {
    ...item,
    tmdbId: item.tmdbId ?? found.tmdbId,
    ...(!item.imdbId && found.imdbId && { imdbId: found.imdbId }),
    ...(!item.backdrop && found.backdrop && { backdrop: found.backdrop }),
    ...(!item.overview && found.overview && { overview: found.overview }),
  }
}

const movies = []
for (const m of library.movies) movies.push(await enrich(m))
const watchlist = []
for (const m of library.watchlist) watchlist.push(await enrich(m))

if (skipped.length) console.log(`\nSkipped:\n  ${skipped.join('\n  ')}`)
console.log(`\n${updated} updated${write ? '' : ' (preview — run with --write to save)'}`)
if (write) await writeLibrary({ movies, watchlist })
