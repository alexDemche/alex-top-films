import type { Movie } from '@/entities/movie'

export function movieUrl(movie: Movie): string {
  const url = new URL(import.meta.env.BASE_URL, window.location.origin)
  url.searchParams.set('film', String(movie.id))
  return url.toString()
}

/** Native share sheet when available, otherwise copy to clipboard. Returns 'copied' when copied. */
export async function shareMovie(movie: Movie): Promise<'shared' | 'copied' | 'failed'> {
  const url = movieUrl(movie)
  if (navigator.share) {
    try {
      await navigator.share({ title: `${movie.title} (${movie.year})`, url })
      return 'shared'
    } catch (error) {
      if ((error as Error).name === 'AbortError') return 'shared'
    }
  }
  try {
    await navigator.clipboard.writeText(url)
    return 'copied'
  } catch {
    return 'failed'
  }
}
