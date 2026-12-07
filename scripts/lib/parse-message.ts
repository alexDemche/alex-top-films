import type { MediaType } from '../../src/entities/movie/types.ts'

export type TmdbRef = { type: 'movie' | 'tv'; id: number }

/** What identifies a title in a message: free text and/or a link. */
export interface TitleQuery {
  query: string
  year?: number
  mediaType?: MediaType
  /** Explicitly a cartoon ("мультик …"): adds the Animation genre. */
  animated?: boolean
  imdbId?: string
  tmdb?: TmdbRef
}

export type Command =
  | ({ kind: 'add'; rating: number; note?: string } & TitleQuery)
  | ({ kind: 'later-add'; note?: string } & TitleQuery)
  | { kind: 'later-list' }
  | { kind: 'later-remove'; id: number }
  | { kind: 'seen'; id: number; rating: number; note?: string }
  | { kind: 'rate'; id: number; rating: number }
  | { kind: 'note'; id: number; note: string }
  | { kind: 'remove'; id: number; confirmed: boolean }
  | { kind: 'find'; query: string }
  | { kind: 'last' }
  | { kind: 'site' }
  | { kind: 'help' }
  | { kind: 'error'; message: string }

/** Reply-keyboard buttons. Telegram sends the button text as a message. */
export const BUTTONS = {
  help: '📖 Як додати',
  later: '👀 Подивитись потім',
  last: '🕐 Останні',
  site: '🌐 Сайт',
} as const

const RATING = String.raw`(\d{1,2}(?:[.,]\d)?)(?:\s*\/\s*10)?(?:\s*(?:бал(?:и|ів|а)?|б\.?|points?|pts|⭐️?|★))?`
const NOTE_SEPARATOR = String.raw`(?:\s*[—–\-|:]\s*|\s*\n\s*)`
const ADD_PATTERN = new RegExp(String.raw`^([\s\S]+?)\s+${RATING}(?:${NOTE_SEPARATOR}([\s\S]+))?$`)
/** Without a rating, ":" and "-" inside titles are common, so only clear separators split the note. */
const LATER_NOTE = /^([\s\S]+?)(?:\s+[—–|]\s*|\s+-\s+|\s*\n\s*)([\s\S]+)$/

// Order matters: "мультсеріал" must be checked before "мульт…".
const CARTOON_SERIES_PREFIX = /^(?:мультсеріал|мультсериал|animated\s+series)\s*[:\-—]?\s+/i
const CARTOON_MOVIE_PREFIX = /^(?:мультфільм|мультфильм|animated\s+movie)\s*[:\-—]?\s+/i
/** Generic "cartoon": film or series, TMDB decides. */
const CARTOON_PREFIX = /^(?:мультик|мульт|cartoon)\s*[:\-—]?\s+/i
const SERIES_PREFIX = /^(?:серіал|сериал|series|tv|show)\s*[:\-—]?\s+/i
const MOVIE_PREFIX = /^(?:фільм|фильм|movie|film)\s*[:\-—]?\s+/i
const LATER_PREFIX =
  /^(?:подивитис[ья]\s+потім|потім|later|watch\s+later|хочу\s+подивитис[ья])\s*[:\-—]?\s+/i
const IMDB_ID = /\b(tt\d{6,})\b/
const TMDB_URL = /themoviedb\.org\/(movie|tv)\/(\d+)/
const URL_PATTERN = /https?:\/\/\S+/g

const BAD_FORMAT =
  'Не бачу оцінки 🤔\nНапиши назву й оцінку від 0 до 10, напр.: «Дюна 9»\nХочеш зберегти на потім? Почни зі слова «потім»: «потім Дюна»'

const NUMBER_HINT = 'Номер фільму можна дізнатись через /find назва'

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
 *   Інтерстеллар 2014 9 — космос          → add to watched with my rating
 *   потім Дюна — радили друзі             → add to "watch later"
 *   /seen 3 9 — шедевр                    → move watch-later #3 to watched
 *   /rate 12 8.5 · /note 12 текст · /remove 12 · /find nolan · /last · /later · /unlater 3
 */
export function parseMessage(input: string): Command {
  const text = input.trim()
  if (!text) return { kind: 'help' }

  switch (text) {
    case BUTTONS.help:
      return { kind: 'help' }
    case BUTTONS.later:
      return { kind: 'later-list' }
    case BUTTONS.last:
      return { kind: 'last' }
    case BUTTONS.site:
      return { kind: 'site' }
  }

  const commandMatch = /^\/(\w+)(?:@\w+)?(?:\s+([\s\S]*))?$/.exec(text)
  const command = commandMatch?.[1]?.toLowerCase()
  const args = commandMatch?.[2]?.trim() ?? ''

  switch (command) {
    case undefined:
      return LATER_PREFIX.test(text) ? parseLater(text.replace(LATER_PREFIX, '')) : parseAdd(text)
    case 'start':
    case 'help':
      return { kind: 'help' }
    case 'site':
      return { kind: 'site' }
    case 'add':
    case 'movie':
      return args ? parseAdd(args, command === 'movie' ? 'movie' : undefined) : { kind: 'help' }
    case 'series':
    case 'tv':
      return args ? parseAdd(args, 'series') : { kind: 'help' }
    case 'later':
      return args ? parseLater(args) : { kind: 'later-list' }
    case 'unlater': {
      const id = parseId(args)
      return id
        ? { kind: 'later-remove', id }
        : {
            kind: 'error',
            message:
              'Напиши номер зі списку «потім», напр.: /unlater 3\nНомери видно в /later (👀 #3)',
          }
    }
    case 'seen':
    case 'watched': {
      const [, rawId, rawRating, note] =
        new RegExp(String.raw`^(\S+)\s+${RATING}(?:${NOTE_SEPARATOR}([\s\S]+))?$`).exec(args) ?? []
      const id = parseId(rawId)
      const rating = rawRating ? parseRating(rawRating) : null
      return id && rating !== null
        ? { kind: 'seen', id, rating, ...(note?.trim() && { note: note.trim() }) }
        : {
            kind: 'error',
            message:
              'Формат: /seen 3 9 — тут 3 це номер у списку «потім» (👀 #3), а 9 — твоя оцінка.\nАбо просто напиши назву й оцінку: «Дюна 9».',
          }
    }
    case 'last':
      return { kind: 'last' }
    case 'find':
    case 'search':
      return args
        ? { kind: 'find', query: args }
        : { kind: 'error', message: 'Напиши, що шукати, напр.: /find дюна' }
    case 'remove':
    case 'delete': {
      const [rawId, ...rest] = args.split(/\s+/)
      const id = parseId(rawId)
      const confirmed = /^(?:так|да|yes|y|!)$/i.test(rest.join(' '))
      return id
        ? { kind: 'remove', id, confirmed }
        : { kind: 'error', message: `Напиши номер фільму, напр.: /remove 12\n${NUMBER_HINT}` }
    }
    case 'rate': {
      const [rawId, rawRating] = args.split(/\s+/)
      const id = parseId(rawId)
      const rating = rawRating ? parseRating(rawRating) : null
      return id && rating !== null
        ? { kind: 'rate', id, rating }
        : {
            kind: 'error',
            message: `Напиши номер фільму й нову оцінку, напр.: /rate 12 8.5\n${NUMBER_HINT}`,
          }
    }
    case 'note': {
      const [, rawId, note] = /^(\S+)\s+([\s\S]+)$/.exec(args) ?? []
      const id = parseId(rawId)
      return id && note
        ? { kind: 'note', id, note: note.trim() }
        : {
            kind: 'error',
            message: `Напиши номер фільму й текст, напр.: /note 12 дуже атмосферно\n${NUMBER_HINT}`,
          }
    }
    default:
      return { kind: 'error', message: `Не знаю команди /${command}. Усі команди — /help` }
  }
}

interface TypeHint {
  mediaType?: MediaType
  animated?: boolean
}

function splitMediaPrefix(text: string, forced?: MediaType): TypeHint & { body: string } {
  const prefixes: Array<[RegExp, TypeHint]> = [
    [CARTOON_SERIES_PREFIX, { mediaType: 'series', animated: true }],
    [CARTOON_MOVIE_PREFIX, { mediaType: 'movie', animated: true }],
    [CARTOON_PREFIX, { animated: true }],
    [SERIES_PREFIX, { mediaType: 'series' }],
    [MOVIE_PREFIX, { mediaType: 'movie' }],
  ]
  for (const [pattern, hint] of prefixes) {
    if (pattern.test(text)) return { body: text.replace(pattern, ''), ...hint }
  }
  return { body: text, ...(forced && { mediaType: forced }) }
}

function parseTitle(raw: string, { mediaType, animated }: TypeHint): TitleQuery | null {
  const imdbId = IMDB_ID.exec(raw)?.[1]
  const tmdbMatch = TMDB_URL.exec(raw)
  const tmdb: TmdbRef | undefined = tmdbMatch
    ? { type: tmdbMatch[1] as 'movie' | 'tv', id: Number(tmdbMatch[2]) }
    : undefined
  let query = raw.replace(URL_PATTERN, ' ').replace(IMDB_ID, ' ').replace(/\s+/g, ' ').trim()

  let year: number | undefined
  const yearMatch = /^(.+?)\s+\(?((?:18|19|20)\d{2})\)?$/.exec(query)
  if (yearMatch?.[1] && yearMatch[2]) {
    query = yearMatch[1].trim()
    year = Number(yearMatch[2])
  }

  if (!query && !imdbId && !tmdb) return null
  const type = mediaType ?? (tmdb ? (tmdb.type === 'tv' ? 'series' : 'movie') : undefined)

  return {
    query,
    ...(year !== undefined && { year }),
    ...(type && { mediaType: type }),
    ...(animated && { animated }),
    ...(imdbId && { imdbId }),
    ...(tmdb && { tmdb }),
  }
}

function parseAdd(text: string, forcedType?: MediaType): Command {
  const { body, ...hint } = splitMediaPrefix(text, forcedType)
  const match = ADD_PATTERN.exec(body)
  const rating = match?.[2] ? parseRating(match[2]) : null
  if (!match?.[1] || rating === null) return { kind: 'error', message: BAD_FORMAT }

  const title = parseTitle(match[1], hint)
  if (!title) return { kind: 'error', message: 'Не бачу назви фільму. Напиши, напр.: «Дюна 9»' }
  const note = match[3]?.trim()
  return { kind: 'add', ...title, rating, ...(note && { note }) }
}

function parseLater(text: string): Command {
  const { body, ...hint } = splitMediaPrefix(text.trim())
  const match = LATER_NOTE.exec(body)
  const title = parseTitle(match?.[1] ?? body, hint)
  if (!title)
    return { kind: 'error', message: 'Напиши назву після слова «потім», напр.: «потім Дюна»' }
  const note = match?.[2]?.trim()
  return { kind: 'later-add', ...title, ...(note && { note }) }
}
