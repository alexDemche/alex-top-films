import { GENRE_LABELS, type Genre } from '../../src/entities/movie/genres.ts'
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

✅ Подивився щось зі списку «потім»? Просто напиши назву й оцінку, як завжди («Дюна 9»), і бот сам перенесе фільм у переглянуті.

Формат: назва [рік] оцінка — нотатка
Постер, рік, режисер, жанри та IMDb підтягнуться самі.
Рік додавай, якщо є кілька фільмів з такою назвою.

🔢 Номери: у кожного фільму є номер, бот показує його у відповідях, напр. «#12 Чужий». У списку «потім» номери свої: «👀 #3 Дюна».

Команди (12 і 3 — номери з прикладу вище):
/find чужий — знайти фільм і дізнатись його номер
/rate 12 8.5 — поставити фільму #12 оцінку 8.5
/note 12 текст — змінити нотатку фільму #12
/remove 12 — видалити фільм #12 (бот перепитає)
/later — показати список «потім»
/unlater 3 — прибрати 👀 #3 зі списку «потім»
/seen 3 9 — подивився 👀 #3, моя оцінка 9
/last — останні переглянуті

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
const genresUk = (genres: readonly Genre[]) => genres.map((g) => GENRE_LABELS[g].uk).join(', ')
const details = (m: WatchItem) =>
  `🎬 ${m.director} · ${genresUk(m.genres)}${m.imdbRating ? ` · IMDb ${fmt(m.imdbRating)}` : ''}`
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
  const notFound = (id: number) =>
    unchanged(`🤷 Не знайшов фільм з номером #${id}.\nДізнатись номер: /find назва`)
  const notInLater = (id: number) =>
    unchanged(`🤷 У списку «потім» немає номера 👀 #${id}.\nПодивитись список: /later`)
  const replaceMovie = (updated: Movie) => movies.map((m) => (m.id === updated.id ? updated : m))

  /** TMDB lookup shared by "add" and "later-add". */
  async function lookup(query: TitleQuery): Promise<TmdbMovie | string> {
    if (!deps.catalog) return '⚠️ TMDB_API_KEY не налаштовано — не можу знайти фільм.'
    const ref = await deps.catalog.resolve(query)
    if (!ref) {
      return `🔎 Не знайшов «${query.query || query.imdbId}».\nПеревір, чи немає описки в назві, або спробуй: назву англійською, додати рік («Дюна 2021 9») або встав посилання з IMDb.`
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
      return unchanged(
        `🌐 Наш сайт: ${deps.siteUrl}\n👀 Список «потім»: ${deps.siteUrl}?list=later`,
      )

    case 'find': {
      const q = normalize(cmd.query)
      const matches = (m: WatchItem) =>
        normalize(`${m.title} ${m.originalTitle} ${m.director}`).includes(q)
      // Watched and watch-later numbers are separate, so spell out the exact commands.
      const lines = [
        ...movies
          .filter(matches)
          .map(
            (m) =>
              `${describe(m)}\n   змінити оцінку: /rate ${m.id} ${fmt(m.rating)} · видалити: /remove ${m.id}`,
          ),
        ...watchlist
          .filter(matches)
          .map(
            (m) =>
              `${describeLater(m)}\n   подивились: /seen ${m.id} 9 · прибрати: /unlater ${m.id}`,
          ),
      ]
      if (!lines.length) return unchanged(`🤷 Нічого не знайшов за «${cmd.query}»`)
      return unchanged(['🔎 Знайшов:', ...lines.slice(0, 10)].join('\n\n'))
    }

    case 'last': {
      const last = [...movies].sort((a, b) => b.id - a.id).slice(0, 7)
      return unchanged(['🕐 Останні переглянуті:', ...last.map(describe)].join('\n'))
    }

    case 'later-list': {
      if (!watchlist.length) {
        return unchanged('👀 Список «потім» поки порожній.\nЩоб додати, напиши: «потім Дюна»')
      }
      const items = [...watchlist].sort((a, b) => a.id - b.id).map(describeLater)
      return unchanged(
        [
          `👀 Подивитись потім (${watchlist.length}):`,
          '',
          ...items,
          '',
          'Подивились? Напиши назву й оцінку, напр. «Дюна 9».',
          'Прибрати зі списку: /unlater номер',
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
        reply: `✅ Переніс у переглянуті: ${describe(movie)}\n🔗 На сайті: ${deps.siteUrl}?film=${movie.id}`,
        change: `seen #${movie.id} ${movie.originalTitle} (${movie.year})`,
      }
    }

    case 'remove': {
      const movie = movieById(cmd.id)
      if (!movie) return notFound(cmd.id)
      if (!cmd.confirmed) {
        // Watched and watch-later numbers overlap, so never delete on the first message.
        const queued = watchlist.find((w) => w.id === cmd.id)
        return unchanged(
          [
            `⚠️ Видалити з переглянутих ${describe(movie)}?`,
            `Якщо так, напиши: /remove ${movie.id} так`,
            ...(queued
              ? [
                  '',
                  `Хотів прибрати ${describeLater(queued)} зі списку «потім»? Тоді: /unlater ${queued.id}`,
                ]
              : []),
          ].join('\n'),
        )
      }
      return {
        library: { movies: movies.filter((m) => m.id !== cmd.id), watchlist },
        reply: `🗑 Видалив: ${describe(movie)}`,
        change: `remove #${movie.id} ${movie.originalTitle} (${movie.year})`,
      }
    }

    case 'rate': {
      const movie = movieById(cmd.id)
      if (!movie) return notFound(cmd.id)
      const updated = { ...movie, rating: cmd.rating }
      return {
        library: { movies: replaceMovie(updated), watchlist },
        reply: `⭐ Нова оцінка: ${describe(updated)} (було ${fmt(movie.rating)})`,
        change: `rate #${movie.id} ${movie.originalTitle} → ${fmt(cmd.rating)}`,
      }
    }

    case 'note': {
      const movie = movieById(cmd.id)
      if (!movie) return notFound(cmd.id)
      return {
        library: { movies: replaceMovie({ ...movie, note: cmd.note }), watchlist },
        reply: `📝 Оновив нотатку: ${describe(movie)}`,
        change: `note #${movie.id} ${movie.originalTitle}`,
      }
    }

    case 'later-add': {
      const found = await lookup(cmd)
      if (typeof found === 'string') return unchanged(found)
      const seen = findDuplicate(movies, found)
      if (seen) return unchanged(`ℹ️ Цей фільм уже є в переглянутих: ${describe(seen)}`)
      const queued = findDuplicate(watchlist, found)
      if (queued) return unchanged(`ℹ️ Він уже є у списку «потім»: ${describeLater(queued)}`)

      const item: WatchItem = {
        ...(await enrich(found, cmd)),
        id: nextId(watchlist),
        ...(cmd.note && { note: cmd.note }),
      }
      return {
        library: { movies, watchlist: [...watchlist, item] },
        reply: [
          `👀 Зберіг на потім: #${item.id} ${name(item)}`,
          details(item),
          '',
          `Коли подивитесь — напиши назву й оцінку: «${item.title} 9»`,
          `Знайшов не той фільм? Прибрати: /unlater ${item.id}`,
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
          `ℹ️ Цей фільм уже є у списку: ${describe(duplicate)}\nЩоб змінити оцінку на ${fmt(cmd.rating)}, напиши: /rate ${duplicate.id} ${fmt(cmd.rating)}`,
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
          details(movie),
          ...(queued ? ['👀 І прибрав його зі списку «потім»'] : []),
          `🔗 На сайті: ${deps.siteUrl}?film=${movie.id}`,
          '',
          `Знайшов не той фільм? Видали: /remove ${movie.id} і спробуй з роком.`,
        ].join('\n'),
        change: `add #${movie.id} ${movie.originalTitle} (${movie.year})`,
      }
    }
  }
}
