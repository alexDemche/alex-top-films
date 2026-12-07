import { useCallback, useMemo, useSyncExternalStore } from 'react'

const listeners = new Set<() => void>()

function subscribe(listener: () => void) {
  listeners.add(listener)
  window.addEventListener('popstate', listener)
  return () => {
    listeners.delete(listener)
    window.removeEventListener('popstate', listener)
  }
}

const getSnapshot = () => window.location.search

/** Marks history entries created by the app, so closing can use history.back(). */
export const PUSHED_KEY = 'atfPushed'

export const isAppPushedEntry = () =>
  Boolean((window.history.state as Record<string, unknown> | null)?.[PUSHED_KEY])

export type HistoryMode = 'push' | 'replace'

/** URL query string as reactive state. Filters → replace, navigation (dialog) → push. */
export function useSearchParams() {
  const search = useSyncExternalStore(subscribe, getSnapshot, () => '')
  const params = useMemo(() => new URLSearchParams(search), [search])

  const update = useCallback(
    (mutate: (next: URLSearchParams) => void, mode: HistoryMode = 'replace') => {
      const next = new URLSearchParams(window.location.search)
      mutate(next)
      const query = next.toString()
      const url = `${window.location.pathname}${query ? `?${query}` : ''}${window.location.hash}`
      if (url === `${window.location.pathname}${window.location.search}${window.location.hash}`)
        return
      if (mode === 'push') window.history.pushState({ [PUSHED_KEY]: true }, '', url)
      else window.history.replaceState(window.history.state, '', url)
      listeners.forEach((listener) => listener())
    },
    [],
  )

  return [params, update] as const
}
