import { useCallback, useMemo } from 'react'
import type { Movie } from '@/entities/movie'
import { isAppPushedEntry, useSearchParams } from '@/shared/lib/useSearchParams'

/** The movie in `?film=<id>`. Opening pushes a history entry so Back closes the dialog. */
export function useSelectedMovie(movies: readonly Movie[]) {
  const [params, update] = useSearchParams()
  const id = Number(params.get('film'))
  const movie = useMemo(() => movies.find((m) => m.id === id) ?? null, [movies, id])

  const open = useCallback(
    (m: Movie) => update((next) => next.set('film', String(m.id)), 'push'),
    [update],
  )

  const close = useCallback(() => {
    if (isAppPushedEntry()) window.history.back()
    else update((next) => next.delete('film'))
  }, [update])

  return { movie, open, close }
}
