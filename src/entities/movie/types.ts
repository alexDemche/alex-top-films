import type { Genre } from './genres.ts'

export type MediaType = 'movie' | 'series'

export interface Movie {
  /** Stable numeric id, used in share links (?film=42). */
  id: number
  mediaType: MediaType
  /** Ukrainian title. */
  title: string
  originalTitle: string
  year: number
  /** Director for movies, creator(s) for series. */
  director: string
  genres: Genre[]
  /** My rating, 0–10, up to one decimal. */
  rating: number
  imdbRating?: number
  note?: string
  /** TMDB image path ("/abc.jpg") or an absolute URL. */
  poster: string
  backdrop?: string
  overview?: { uk?: string; en?: string }
  tmdbId?: number
  imdbId?: string
  /** CSS colour used for glows/accents. */
  accent?: string
  /** ISO date (YYYY-MM-DD) when the entry was added. */
  addedAt?: string
}

/** A title I want to watch later: same shape as Movie, without my rating. `note` = why. */
export type WatchItem = Omit<Movie, 'rating'>

/** Anything shown as a poster card or in the details dialog. */
export type Title = Movie | WatchItem

export const isRated = (title: Title): title is Movie => 'rating' in title

/** How titles are grouped on the site: animation (films or series) is its own kind. */
export type Kind = MediaType | 'cartoon'
export const KINDS = ['movie', 'series', 'cartoon'] as const satisfies readonly Kind[]

export const kindOf = (title: Pick<WatchItem, 'mediaType' | 'genres'>): Kind =>
  title.genres.includes('Animation') ? 'cartoon' : title.mediaType
