import type { Genre } from '../../src/entities/movie/genres.ts'
import type { Movie } from '../../src/entities/movie/types.ts'
import type { TitleQuery, TmdbRef } from './parse-message.ts'

const API = 'https://api.themoviedb.org/3'

/** TMDB movie + TV genre ids → our canonical genres. */
const GENRE_MAP: Record<number, Genre[]> = {
  28: ['Action'],
  12: ['Adventure'],
  16: ['Animation'],
  35: ['Comedy'],
  80: ['Crime'],
  99: ['Documentary'],
  18: ['Drama'],
  10751: ['Family'],
  14: ['Fantasy'],
  36: ['History'],
  27: ['Horror'],
  10402: ['Music'],
  9648: ['Mystery'],
  10749: ['Romance'],
  878: ['Sci-Fi'],
  53: ['Thriller'],
  10752: ['War'],
  37: ['Western'],
  10759: ['Action', 'Adventure'],
  10762: ['Family'],
  10765: ['Sci-Fi', 'Fantasy'],
  10768: ['War'],
}

export interface SearchResult {
  id: number
  media_type?: string
  title?: string
  name?: string
  original_title?: string
  original_name?: string
  release_date?: string
  first_air_date?: string
  vote_count: number
}

const normalizeTitle = (s: string) =>
  s
    .toLocaleLowerCase()
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()

/** Exact title match (localized or original) first, then the most-voted title. */
export function pickBest(
  results: readonly SearchResult[],
  query: string,
): SearchResult | undefined {
  const q = normalizeTitle(query)
  const isExact = (r: SearchResult) =>
    [r.title, r.name, r.original_title, r.original_name].some((t) => t && normalizeTitle(t) === q)
  return [...results].sort(
    (a, b) => Number(isExact(b)) - Number(isExact(a)) || b.vote_count - a.vote_count,
  )[0]
}

interface AltTitle {
  iso_3166_1: string
  title: string
}

interface Translation {
  iso_639_1: string
  data: { title?: string; name?: string; overview?: string }
}

interface Details {
  id: number
  title?: string
  name?: string
  original_title?: string
  original_name?: string
  release_date?: string
  first_air_date?: string
  overview?: string
  poster_path: string | null
  backdrop_path: string | null
  genres: Array<{ id: number }>
  created_by?: Array<{ name: string }>
  credits?: { crew: Array<{ job: string; name: string }> }
  external_ids?: { imdb_id?: string | null }
  imdb_id?: string | null
  translations?: { translations: Translation[] }
  images?: { posters: Array<{ file_path: string; iso_639_1: string | null; vote_average: number }> }
  /** Movies use `titles`, TV uses `results`. */
  alternative_titles?: { titles?: AltTitle[]; results?: AltTitle[] }
}

/** The movie fields TMDB can fill in; rating/note/id come from the user. */
export type TmdbMovie = Omit<Movie, 'id' | 'rating' | 'note' | 'addedAt' | 'imdbRating' | 'accent'>

export class TmdbClient {
  private readonly token: string

  constructor(token: string) {
    this.token = token
  }

  private async get<T>(
    path: string,
    params: Record<string, string | number | undefined> = {},
  ): Promise<T> {
    const url = new URL(API + path)
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined) url.searchParams.set(key, String(value))
    }
    // v4 read-access tokens are JWTs; v3 keys go into the query string.
    const isBearer = this.token.startsWith('eyJ')
    if (!isBearer) url.searchParams.set('api_key', this.token)
    const response = await fetch(url, {
      headers: isBearer ? { Authorization: `Bearer ${this.token}` } : {},
    })
    if (!response.ok) throw new Error(`TMDB ${path}: HTTP ${response.status}`)
    return (await response.json()) as T
  }

  /** Finds the best TMDB match for a parsed command, or null. */
  async resolve(q: TitleQuery): Promise<TmdbRef | null> {
    if (q.tmdb) return q.tmdb
    if (q.imdbId) {
      const found = await this.get<{ movie_results: SearchResult[]; tv_results: SearchResult[] }>(
        `/find/${q.imdbId}`,
        { external_source: 'imdb_id' },
      )
      const movie = found.movie_results[0]
      const tv = found.tv_results[0]
      if (movie) return { type: 'movie', id: movie.id }
      if (tv) return { type: 'tv', id: tv.id }
      return null
    }

    const attempt = async (query: string, year?: number) => {
      return pickBest(await this.search(query, year, q.mediaType), query)
    }
    // "Blade Runner 2049" looks like title + year; fall back to the full string.
    // Filler words people add ("Термінатор 2 частина") that TMDB titles don't have.
    const simplified = q.query
      .replace(/(^|\s)(?:частина|част\.|ч\.|part|серія|фільм)(?=\s|$)/giu, ' ')
      .replace(/\s+/g, ' ')
      .trim()
    const best =
      (await attempt(q.query, q.year)) ??
      (q.year ? await attempt(`${q.query} ${q.year}`) : undefined) ??
      (simplified && simplified !== q.query ? await attempt(simplified, q.year) : undefined)
    if (!best) return null
    const type =
      best.media_type === 'tv' || (!best.media_type && q.mediaType === 'series') ? 'tv' : 'movie'
    return { type, id: best.id }
  }

  private async search(query: string, year: number | undefined, mediaType?: Movie['mediaType']) {
    const yearOf = (r: SearchResult) =>
      Number((r.release_date ?? r.first_air_date ?? '').slice(0, 4))
    if (mediaType) {
      const path = mediaType === 'series' ? '/search/tv' : '/search/movie'
      const yearParam = mediaType === 'series' ? 'first_air_date_year' : 'year'
      const res = await this.get<{ results: SearchResult[] }>(path, {
        query,
        language: 'uk-UA',
        [yearParam]: year,
      })
      return res.results
    }
    const res = await this.get<{ results: SearchResult[] }>('/search/multi', {
      query,
      language: 'uk-UA',
    })
    return res.results.filter(
      (r) =>
        (r.media_type === 'movie' || r.media_type === 'tv') &&
        (!year || Math.abs(yearOf(r) - year) <= 1),
    )
  }

  async details(ref: TmdbRef): Promise<TmdbMovie> {
    const d = await this.get<Details>(`/${ref.type}/${ref.id}`, {
      language: 'en-US',
      append_to_response: 'credits,external_ids,translations,images,alternative_titles',
      include_image_language: 'uk,en,null',
    })

    const translation = (lang: string) =>
      d.translations?.translations.find((t) => t.iso_639_1 === lang)?.data
    const uk = translation('uk')
    // Some translations have an empty title; the UA alternative title often has it.
    const alternatives = d.alternative_titles?.titles ?? d.alternative_titles?.results ?? []
    const ukAlternative = alternatives.find((a) => a.iso_3166_1 === 'UA')?.title
    const englishTitle = d.title ?? d.name ?? d.original_title ?? d.original_name ?? 'Untitled'
    const date = d.release_date || d.first_air_date || ''

    const people =
      ref.type === 'tv' && d.created_by?.length
        ? d.created_by.map((p) => p.name)
        : (d.credits?.crew ?? []).filter((c) => c.job === 'Director').map((c) => c.name)

    const genres = [...new Set(d.genres.flatMap((g) => GENRE_MAP[g.id] ?? []))]
    const ukPoster = d.images?.posters
      .filter((p) => p.iso_639_1 === 'uk')
      .sort((a, b) => b.vote_average - a.vote_average)[0]?.file_path
    const poster = ukPoster ?? d.poster_path
    const imdbId = d.external_ids?.imdb_id ?? d.imdb_id ?? undefined
    const overviewUk = uk?.overview?.trim()
    const overviewEn = d.overview?.trim()

    if (!poster) throw new Error(`TMDB ${ref.type}/${ref.id} has no poster`)

    return {
      mediaType: ref.type === 'tv' ? 'series' : 'movie',
      title: (uk?.title || uk?.name || ukAlternative)?.trim() || englishTitle,
      originalTitle: englishTitle,
      year: Number(date.slice(0, 4)) || new Date().getFullYear(),
      director: people.slice(0, 3).join(', ') || 'Unknown',
      genres: genres.length ? genres : ['Drama'],
      poster,
      ...(d.backdrop_path && { backdrop: d.backdrop_path }),
      ...((overviewUk || overviewEn) && {
        overview: { ...(overviewUk && { uk: overviewUk }), ...(overviewEn && { en: overviewEn }) },
      }),
      tmdbId: d.id,
      ...(imdbId && { imdbId }),
    }
  }
}

export async function fetchImdbRating(
  imdbId: string,
  omdbKey: string,
): Promise<number | undefined> {
  const url = new URL('https://www.omdbapi.com/')
  url.searchParams.set('i', imdbId)
  url.searchParams.set('apikey', omdbKey)
  const response = await fetch(url)
  if (!response.ok) return undefined
  const data = (await response.json()) as { imdbRating?: string }
  const rating = Number(data.imdbRating)
  return Number.isFinite(rating) && rating > 0 ? rating : undefined
}
