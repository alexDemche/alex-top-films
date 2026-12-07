import type { Genre } from '../../src/entities/movie/genres.ts'
import type { Movie, WatchItem } from '../../src/entities/movie/types.ts'
import { nextId, type Library } from './library.ts'
import type { Command, TmdbRef, TitleQuery } from './parse-message.ts'
import type { TmdbMovie } from './tmdb.ts'

export interface Catalog {
  resolve(query: TitleQuery): Promise<TmdbRef | null>
  details(ref: TmdbRef): Promise<TmdbMovie>
}

export interface ExecuteDeps {
  catalog: Catalog | null
  imdbRating?: (imdbId: string) => Promise<number | undefined>
  today: string
  siteUrl: string
}

export interface ExecuteResult {
  library: Library
  reply: string
  /** Set when the library changed; used as a commit message line. */
  change?: string
}

const ACCENTS: Partial<Record<Genre, string>> = {
  'Sci-Fi': '#6b8cce',
  Horror: '#b03a2e',
  Thriller: '#8a5a44',
  Crime: '#9b2d30',
  Fantasy: '#7d5ba6',
  Adventure: '#c58b3a',
  Action: '#d0632b',
  Comedy: '#e0b84a',
  Romance: '#c45a7a',
  War: '#6b6b4e',
  History: '#a8834f',
  Mystery: '#3d5a80',
  Animation: '#4fa3a5',
  Family: '#5a9e6f',
  Drama: '#c9a227',
}

export const DELAY_NOTE = '⚡ Відповідаю за кілька секунд, сайт оновлюється ще через 1–2 хв.'

export const HELP = `🎬 Подивився — напиши назву і свою оцінку:

Інтерстеллар 9.5
Термінатор 2 9.1 бал
Чужий 1979 8.9 — класика
серіал Чорнобиль 9.5
мультик Шрек 9
мультсеріал Гравіті Фолз 9.5

👀 Хочеш подивитись потім — почни з «потім»:

потім Дюна
потім серіал Dark — радили друзі

Коли подивишся: /seen 3 9 — нотатка
(3 — номер у списку «потім»)

Формат: назва [рік] оцінка — нотатка
Постер, рік, режисер, жанри та IMDb підтягнуться самі.
Рік додавай, якщо є кілька фільмів з такою назвою.

Команди:
/later — список «подивитись потім»
/unlater 3 — прибрати зі списку «потім»
/find nolan — знайти (покаже номер)
/last — останні переглянуті
/rate 12 8.5 — змінити оцінку
/note 12 текст — змінити нотатку
/remove 12 — видалити

${DELAY_NOTE}`

const fmt = (n: number) => n.toFixed(1).replace(/\.0$/, '')
const name = (m: WatchItem) =>
  `${m.title}${m.originalTitle !== m.title ? ` / ${m.originalTitle}` : ''} (${m.year})`
const describe = (m: Movie) => `#${m.id} ${name(m)} — ${fmt(m.rating)}/10`
const kindWord = (m: WatchItem) => {
  const series = m.mediaType === 'series'
  if (m.genres.includes('Animation')) return series ? 'мультсеріал' : 'мультфільм'
  return series ? 'серіал' : 'фільм'
}
const describeLater = (m: WatchItem) => `👀 #${m.id} ${name(m)}`

const normalize = (s: string) =>
  s
    .toLocaleLowerCase()
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .trim()

export function findDuplicate<T extends WatchItem>(
  items: readonly T[],
  candidate: TmdbMovie,
): T | undefined {
  return items.find(
    (m) =>
      (candidate.tmdbId !== undefined &&
        m.tmdbId === candidate.tmdbId &&
        m.mediaType === candidate.mediaType) ||
      (candidate.imdbId !== undefined && m.imdbId === candidate.imdbId) ||
      (normalize(m.originalTitle) === normalize(candidate.originalTitle) &&
        m.year === candidate.year),
  )
}

const accentFor = (genres: readonly Genre[]) =>
  genres.map((g) => ACCENTS[g]).find(Boolean) ?? '#e5b453'

export async function execute(
  cmd: Command,
  library: Library,
  deps: ExecuteDeps,
): Promise<ExecuteResult> {
  const { movies, watchlist } = library
  const unchanged = (reply: string): ExecuteResult => ({ library, reply })
  const movieById = (id: number) => movies.find((m) => m.id === id)
  const laterById = (id: number) => watchlist.find((m) => m.id === id)
  const notFound = (id: number) => unchanged(`🤷 Немає запису #${id}. Знайди номер через /find`)
  const notInLater = (id: number) =>
    unchanged(`🤷 У списку «потім» немає #${id}. Подивись список: /later`)
  const replaceMovie = (updated: Movie) => movies.map((m) => (m.id === updated.id ? updated : m))

  /** TMDB lookup shared by "add" and "later-add". */
  async function lookup(query: TitleQuery): Promise<TmdbMovie | string> {
    if (!deps.catalog) return '⚠️ TMDB_API_KEY не налаштовано — не можу знайти фільм.'
    const ref = await deps.catalog.resolve(query)
    if (!ref) {
      return `🔎 Не знайшов «${query.query || query.imdbId}» на TMDB. Спробуй англійську назву, рік або посилання IMDb/TMDB.`
    }
    return deps.catalog.details(ref)
  }

  async function enrich(found: TmdbMovie, query: TitleQuery) {
    const imdbRating =
      found.imdbId && deps.imdbRating ? await deps.imdbRating(found.imdbId) : undefined
    // "мультик …" guarantees the cartoon section even if TMDB lacks the Animation genre.
    const genres: Genre[] =
      query.animated && !found.genres.includes('Animation')
        ? ['Animation', ...found.genres]
        : found.genres
    return {
      ...found,
      genres,
      mediaType: query.mediaType ?? found.mediaType,
      ...(imdbRating !== undefined && { imdbRating }),
      accent: accentFor(found.genres),
      addedAt: deps.today,
    }
  }

  switch (cmd.kind) {
    case 'help':
      return unchanged(HELP)

    case 'error':
      return unchanged(`⚠️ ${cmd.message}`)

    case 'site':
      return unchanged(`🌐 Сайт: ${deps.siteUrl}\n👀 Подивитись потім: ${deps.siteUrl}?list=later`)

    case 'find': {
      const q = normalize(cmd.query)
      const matches = (m: WatchItem) =>
        normalize(`${m.title} ${m.originalTitle} ${m.director}`).includes(q)
      const lines = [
        ...movies.filter(matches).map(describe),
        ...watchlist.filter(matches).map(describeLater),
      ]
      return unchanged(
        lines.length ? lines.slice(0, 20).join('\n') : `🤷 Нічого не знайшов за «${cmd.query}»`,
      )
    }

    case 'last': {
      const last = [...movies].sort((a, b) => b.id - a.id).slice(0, 7)
      return unchanged(last.map(describe).join('\n'))
    }

    case 'later-list': {
      if (!watchlist.length) {
        return unchanged('👀 Список «потім» порожній.\nДодати: потім Дюна')
      }
      const items = [...watchlist].sort((a, b) => a.id - b.id).map(describeLater)
      return unchanged(
        [
          `👀 Подивитись потім (${watchlist.length}):`,
          '',
          ...items,
          '',
          `Подивився? /seen ${watchlist[0]?.id ?? 1} 9 — нотатка`,
          `🌐 ${deps.siteUrl}?list=later`,
        ].join('\n'),
      )
    }

    case 'later-remove': {
      const item = laterById(cmd.id)
      if (!item) return notInLater(cmd.id)
      return {
        library: { movies, watchlist: watchlist.filter((m) => m.id !== cmd.id) },
        reply: `🗑 Прибрав зі списку «потім»: ${name(item)}`,
        change: `unlater #${item.id} ${item.originalTitle} (${item.year})`,
      }
    }

    case 'seen': {
      const item = laterById(cmd.id)
      if (!item) return notInLater(cmd.id)
      const movie: Movie = { ...item, id: nextId(movies), rating: cmd.rating, addedAt: deps.today }
      // The watch-later note was "why"; the new one (if any) is my impression.
      delete movie.note
      if (cmd.note) movie.note = cmd.note
      return {
        library: {
          movies: [...movies, movie],
          watchlist: watchlist.filter((m) => m.id !== cmd.id),
        },
        reply: `✅ Переніс у переглянуті: ${describe(movie)}\n🔗 ${deps.siteUrl}?film=${movie.id}`,
        change: `seen #${movie.id} ${movie.originalTitle} (${movie.year})`,
      }
    }

    case 'remove': {
      const movie = movieById(cmd.id)
      if (!movie) return notFound(cmd.id)
      return {
        library: { movies: movies.filter((m) => m.id !== cmd.id), watchlist },
        reply: `🗑 Видалив ${describe(movie)}`,
        change: `remove #${movie.id} ${movie.originalTitle} (${movie.year})`,
      }
    }

    case 'rate': {
      const movie = movieById(cmd.id)
      if (!movie) return notFound(cmd.id)
      const updated = { ...movie, rating: cmd.rating }
      return {
        library: { movies: replaceMovie(updated), watchlist },
        reply: `⭐ ${describe(updated)} (було ${fmt(movie.rating)})`,
        change: `rate #${movie.id} ${movie.originalTitle} → ${fmt(cmd.rating)}`,
      }
    }

    case 'note': {
      const movie = movieById(cmd.id)
      if (!movie) return notFound(cmd.id)
      return {
        library: { movies: replaceMovie({ ...movie, note: cmd.note }), watchlist },
        reply: `📝 Оновив нотатку для ${describe(movie)}`,
        change: `note #${movie.id} ${movie.originalTitle}`,
      }
    }

    case 'later-add': {
      const found = await lookup(cmd)
      if (typeof found === 'string') return unchanged(found)
      const seen = findDuplicate(movies, found)
      if (seen) return unchanged(`ℹ️ Ти вже дивився: ${describe(seen)}`)
      const queued = findDuplicate(watchlist, found)
      if (queued) return unchanged(`ℹ️ Вже є у списку «потім»: ${describeLater(queued)}`)

      const item: WatchItem = {
        ...(await enrich(found, cmd)),
        id: nextId(watchlist),
        ...(cmd.note && { note: cmd.note }),
      }
      return {
        library: { movies, watchlist: [...watchlist, item] },
        reply: [
          `👀 Зберіг на потім: #${item.id} ${name(item)}`,
          `🎬 ${item.director} · ${item.genres.join(', ')}${item.imdbRating ? ` · IMDb ${fmt(item.imdbRating)}` : ''}`,
          `Подивишся — напиши: /seen ${item.id} 9`,
          `Не той? /unlater ${item.id}`,
        ].join('\n'),
        change: `later #${item.id} ${item.originalTitle} (${item.year})`,
      }
    }

    case 'add': {
      const found = await lookup(cmd)
      if (typeof found === 'string') return unchanged(found)
      const duplicate = findDuplicate(movies, found)
      if (duplicate) {
        return unchanged(
          `ℹ️ Вже є у списку: ${describe(duplicate)}\nЗмінити оцінку: /rate ${duplicate.id} ${fmt(cmd.rating)}`,
        )
      }

      const movie: Movie = {
        ...(await enrich(found, cmd)),
        id: nextId(movies),
        rating: cmd.rating,
        ...(cmd.note && { note: cmd.note }),
      }
      // Watched something from the watch-later list → take it off that list.
      const queued = findDuplicate(watchlist, found)
      const kind = kindWord(movie)
      return {
        library: {
          movies: [...movies, movie],
          watchlist: queued ? watchlist.filter((m) => m.id !== queued.id) : watchlist,
        },
        reply: [
          `✅ Додав ${kind}: ${describe(movie)}`,
          `🎬 ${movie.director} · ${movie.genres.join(', ')}${movie.imdbRating ? ` · IMDb ${fmt(movie.imdbRating)}` : ''}`,
          ...(queued ? ['👀 Прибрав зі списку «потім»'] : []),
          `🔗 ${deps.siteUrl}?film=${movie.id}`,
          `Не той? /remove ${movie.id}`,
        ].join('\n'),
        change: `add #${movie.id} ${movie.originalTitle} (${movie.year})`,
      }
    }
  }
}
