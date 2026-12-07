import { useCallback, useMemo } from 'react'
import type { Movie, Title, WatchItem } from '@/entities/movie'
import { isAppPushedEntry, useSearchParams } from '@/shared/lib/useSearchParams'
import { titleParam } from './titleParam'

/**
 * The title in `?film=<id>` (watched) or `?later=<id>` (watch later).
 * Opening pushes a history entry so Back closes the dialog.
 */
export function useSelectedTitle(movies: readonly Movie[], watchlist: readonly WatchItem[]) {
  const [params, update] = useSearchParams()
  const filmId = Number(params.get('film'))
  const laterId = Number(params.get('later'))

  const title = useMemo<Title | null>(
    () => movies.find((m) => m.id === filmId) ?? watchlist.find((m) => m.id === laterId) ?? null,
    [movies, watchlist, filmId, laterId],
  )

  const open = useCallback(
    (t: Title) => update((next) => next.set(titleParam(t), String(t.id)), 'push'),
    [update],
  )

  const close = useCallback(() => {
    if (isAppPushedEntry()) window.history.back()
    else
      update((next) => {
        next.delete('film')
        next.delete('later')
      })
  }, [update])

  return { title, open, close }
}
