import type { MediaType } from '../../src/entities/movie/types.ts'

export type TmdbRef = { type: 'movie' | 'tv'; id: number }

export type Command =
  | {
      kind: 'add'
      query: string
      rating: number
      year?: number
      note?: string
      mediaType?: MediaType
      imdbId?: string
      tmdb?: TmdbRef
    }
  | { kind: 'rate'; id: number; rating: number }
  | { kind: 'note'; id: number; note: string }
  | { kind: 'remove'; id: number }
  | { kind: 'find'; query: string }
  | { kind: 'last' }
  | { kind: 'help' }
  | { kind: 'error'; message: string }

const RATING = String.raw`(\d{1,2}(?:[.,]\d)?)(?:\s*\/\s*10)?(?:\s*(?:бал(?:и|ів|а)?|б\.?|points?|pts|⭐️?|★))?`
const NOTE_SEPARATOR = String.raw`(?:\s*[—–\-|:]\s*|\s*\n\s*)`
const ADD_PATTERN = new RegExp(String.raw`^([\s\S]+?)\s+${RATING}(?:${NOTE_SEPARATOR}([\s\S]+))?$`)

const SERIES_PREFIX = /^(?:серіал|сериал|series|tv|show)\s*[:\-—]?\s+/i
const MOVIE_PREFIX = /^(?:фільм|фильм|movie|film)\s*[:\-—]?\s+/i
const IMDB_ID = /\b(tt\d{6,})\b/
const TMDB_URL = /themoviedb\.org\/(movie|tv)\/(\d+)/
const URL_PATTERN = /https?:\/\/\S+/g

export function parseRating(raw: string): number | null {
  const n = Number(raw.replace(',', '.'))
  return Number.isFinite(n) && n >= 0 && n <= 10 ? n : null
}

function parseId(raw: string | undefined): number | null {
  const n = Number(raw?.replace(/^#/, ''))
  return Number.isInteger(n) && n > 0 ? n : null
}

/**
 * Parses a free-form message (Telegram or CLI) into a command.
 *
 *   Interstellar 9.5
 *   Інтерстеллар 2014 9 — космос і батьківська любов
 *   серіал Lost 9 | острів і загадки
 *   https://www.imdb.com/title/tt0816692/ 9
 *   /rate 12 8.5 · /note 12 текст · /remove 12 · /find nolan · /last · /help
 */
export function parseMessage(input: string): Command {
  const text = input.trim()
  if (!text) return { kind: 'help' }

  const commandMatch = /^\/(\w+)(?:@\w+)?(?:\s+([\s\S]*))?$/.exec(text)
  const command = commandMatch?.[1]?.toLowerCase()
  const args = commandMatch?.[2]?.trim() ?? ''

  switch (command) {
    case undefined:
      return parseAdd(text)
    case 'start':
    case 'help':
      return { kind: 'help' }
    case 'add':
    case 'movie':
      return args ? parseAdd(args, command === 'movie' ? 'movie' : undefined) : { kind: 'help' }
    case 'series':
    case 'tv':
      return args ? parseAdd(args, 'series') : { kind: 'help' }
    case 'last':
      return { kind: 'last' }
    case 'find':
    case 'search':
      return args
        ? { kind: 'find', query: args }
        : { kind: 'error', message: 'Напиши, що шукати: /find nolan' }
    case 'remove':
    case 'delete': {
      const id = parseId(args)
      return id ? { kind: 'remove', id } : { kind: 'error', message: 'Формат: /remove 12' }
    }
    case 'rate': {
      const [rawId, rawRating] = args.split(/\s+/)
      const id = parseId(rawId)
      const rating = rawRating ? parseRating(rawRating) : null
      return id && rating !== null
        ? { kind: 'rate', id, rating }
        : { kind: 'error', message: 'Формат: /rate 12 8.5' }
    }
    case 'note': {
      const [, rawId, note] = /^(\S+)\s+([\s\S]+)$/.exec(args) ?? []
      const id = parseId(rawId)
      return id && note
        ? { kind: 'note', id, note: note.trim() }
        : { kind: 'error', message: 'Формат: /note 12 текст нотатки' }
    }
    default:
      return { kind: 'error', message: `Невідома команда /${command}. Напиши /help` }
  }
}

function parseAdd(text: string, forcedType?: MediaType): Command {
  let body = text
  let mediaType = forcedType
  if (SERIES_PREFIX.test(body)) {
    mediaType = 'series'
    body = body.replace(SERIES_PREFIX, '')
  } else if (MOVIE_PREFIX.test(body)) {
    mediaType = 'movie'
    body = body.replace(MOVIE_PREFIX, '')
  }

  const match = ADD_PATTERN.exec(body)
  const rating = match?.[2] ? parseRating(match[2]) : null
  if (!match?.[1] || rating === null) {
    return {
      kind: 'error',
      message:
        'Не бачу оцінки. Формат: «Назва [рік] оцінка — нотатка», напр. «Інтерстеллар 9.5 — космос»',
    }
  }

  let head = match[1].trim()
  const note = match[3]?.trim() || undefined

  const imdbId = IMDB_ID.exec(head)?.[1]
  const tmdbMatch = TMDB_URL.exec(head)
  const tmdb: TmdbRef | undefined = tmdbMatch
    ? { type: tmdbMatch[1] as 'movie' | 'tv', id: Number(tmdbMatch[2]) }
    : undefined
  head = head.replace(URL_PATTERN, ' ').replace(IMDB_ID, ' ').replace(/\s+/g, ' ').trim()

  let year: number | undefined
  const yearMatch = /^(.+?)\s+\(?((?:18|19|20)\d{2})\)?$/.exec(head)
  if (yearMatch?.[1] && yearMatch[2]) {
    head = yearMatch[1].trim()
    year = Number(yearMatch[2])
  }

  if (!head && !imdbId && !tmdb) {
    return { kind: 'error', message: 'Не бачу назви фільму.' }
  }

  if (tmdb) mediaType ??= tmdb.type === 'tv' ? 'series' : 'movie'

  return {
    kind: 'add',
    query: head,
    rating,
    ...(year !== undefined && { year }),
    ...(note && { note }),
    ...(mediaType && { mediaType }),
    ...(imdbId && { imdbId }),
    ...(tmdb && { tmdb }),
  }
}
