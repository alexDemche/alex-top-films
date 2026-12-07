const TMDB_IMAGE_BASE = 'https://image.tmdb.org/t/p'

export type PosterSize = 'w185' | 'w342' | 'w500' | 'w780' | 'w1280' | 'original'

/** Resolves a TMDB path ("/abc.jpg") or absolute URL into a sized image URL. */
export function imageUrl(pathOrUrl: string, size: PosterSize): string {
  if (/^https?:\/\//.test(pathOrUrl)) return pathOrUrl
  return `${TMDB_IMAGE_BASE}/${size}${pathOrUrl}`
}
