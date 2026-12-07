import type { Genre } from '../../src/entities/movie/genres.ts'
import type { Movie } from '../../src/entities/movie/types.ts'
import type { Command } from './parse-message.ts'
import { nextId } from './movies-store.ts'
import type { ResolveQuery, TmdbMovie } from './tmdb.ts'
import type { TmdbRef } from './parse-message.ts'

export interface Catalog {
  resolve(query: ResolveQuery): Promise<TmdbRef | null>
  details(ref: TmdbRef): Promise<TmdbMovie>
}

export interface ExecuteDeps {
  catalog: Catalog | null
  imdbRating?: (imdbId: string) => Promise<number | undefined>
  today: string
  siteUrl: string
}

export interface ExecuteResult {
  movies: Movie[]
  reply: string
  /** Set when movies changed; used as a commit message line. */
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

export const HELP = `🎬 Як додати фільм — просто напиши:

Інтерстеллар 9.5
Інтерстеллар 2014 9 — космос і батьківська любов
серіал Lost 9 | острів і загадки
https://www.imdb.com/title/tt0816692/ 9

Формат: назва [рік] оцінка — нотатка
Постер, рік, режисер, жанри та IMDb підтягнуться самі.

Команди:
/find nolan — знайти у списку (покаже id)
/last — останні додані
/rate 12 8.5 — змінити оцінку
/note 12 текст — змінити нотатку
/remove 12 — видалити`

const fmt = (n: number) => n.toFixed(1).replace(/\.0$/, '')
const describe = (m: Movie) =>
  `#${m.id} ${m.title}${m.originalTitle !== m.title ? ` / ${m.originalTitle}` : ''} (${m.year}) — ${fmt(m.rating)}/10`

const normalize = (s: string) =>
  s
    .toLocaleLowerCase()
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .trim()

export function findDuplicate(movies: readonly Movie[], candidate: TmdbMovie): Movie | undefined {
  return movies.find(
    (m) =>
      (candidate.tmdbId !== undefined &&
        m.tmdbId === candidate.tmdbId &&
        m.mediaType === candidate.mediaType) ||
      (candidate.imdbId !== undefined && m.imdbId === candidate.imdbId) ||
      (normalize(m.originalTitle) === normalize(candidate.originalTitle) &&
        m.year === candidate.year),
  )
}

export async function execute(
  cmd: Command,
  movies: Movie[],
  deps: ExecuteDeps,
): Promise<ExecuteResult> {
  const byId = (id: number) => movies.find((m) => m.id === id)
  const notFound = (id: number) => ({
    movies,
    reply: `🤷 Немає запису #${id}. Знайди id через /find`,
  })
  const replace = (updated: Movie) => movies.map((m) => (m.id === updated.id ? updated : m))

  switch (cmd.kind) {
    case 'help':
      return { movies, reply: HELP }

    case 'error':
      return { movies, reply: `⚠️ ${cmd.message}` }

    case 'find': {
      const q = normalize(cmd.query)
      const hits = movies.filter((m) =>
        normalize(`${m.title} ${m.originalTitle} ${m.director}`).includes(q),
      )
      return {
        movies,
        reply: hits.length
          ? hits.slice(0, 15).map(describe).join('\n')
          : `🤷 Нічого не знайшов за «${cmd.query}»`,
      }
    }

    case 'last': {
      const last = [...movies].sort((a, b) => b.id - a.id).slice(0, 7)
      return { movies, reply: last.map(describe).join('\n') }
    }

    case 'remove': {
      const movie = byId(cmd.id)
      if (!movie) return notFound(cmd.id)
      return {
        movies: movies.filter((m) => m.id !== cmd.id),
        reply: `🗑 Видалив ${describe(movie)}`,
        change: `remove #${movie.id} ${movie.originalTitle} (${movie.year})`,
      }
    }

    case 'rate': {
      const movie = byId(cmd.id)
      if (!movie) return notFound(cmd.id)
      const updated = { ...movie, rating: cmd.rating }
      return {
        movies: replace(updated),
        reply: `⭐ ${describe(updated)} (було ${fmt(movie.rating)})`,
        change: `rate #${movie.id} ${movie.originalTitle} → ${fmt(cmd.rating)}`,
      }
    }

    case 'note': {
      const movie = byId(cmd.id)
      if (!movie) return notFound(cmd.id)
      return {
        movies: replace({ ...movie, note: cmd.note }),
        reply: `📝 Оновив нотатку для ${describe(movie)}`,
        change: `note #${movie.id} ${movie.originalTitle}`,
      }
    }

    case 'add': {
      if (!deps.catalog)
        return { movies, reply: '⚠️ TMDB_API_KEY не налаштовано — не можу знайти фільм.' }
      const ref = await deps.catalog.resolve(cmd)
      if (!ref) {
        return {
          movies,
          reply: `🔎 Не знайшов «${cmd.query || cmd.imdbId}» на TMDB. Спробуй англійську назву, рік або посилання IMDb/TMDB.`,
        }
      }
      const found = await deps.catalog.details(ref)
      const duplicate = findDuplicate(movies, found)
      if (duplicate) {
        return {
          movies,
          reply: `ℹ️ Вже є у списку: ${describe(duplicate)}\nЗмінити оцінку: /rate ${duplicate.id} ${fmt(cmd.rating)}`,
        }
      }

      const imdbRating =
        found.imdbId && deps.imdbRating ? await deps.imdbRating(found.imdbId) : undefined
      const movie: Movie = {
        ...found,
        id: nextId(movies),
        mediaType: cmd.mediaType ?? found.mediaType,
        rating: cmd.rating,
        ...(imdbRating !== undefined && { imdbRating }),
        ...(cmd.note && { note: cmd.note }),
        accent: found.genres.map((g) => ACCENTS[g]).find(Boolean) ?? '#e5b453',
        addedAt: deps.today,
      }
      const kind = movie.mediaType === 'series' ? 'серіал' : 'фільм'
      return {
        movies: [...movies, movie],
        reply: [
          `✅ Додав ${kind}: ${describe(movie)}`,
          `🎬 ${movie.director} · ${movie.genres.join(', ')}${imdbRating ? ` · IMDb ${fmt(imdbRating)}` : ''}`,
          `🔗 ${deps.siteUrl}?film=${movie.id}`,
          `Не той? /remove ${movie.id}`,
        ].join('\n'),
        change: `add #${movie.id} ${movie.originalTitle} (${movie.year})`,
      }
    }
  }
}
