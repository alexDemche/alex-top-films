import { useCallback, useMemo } from 'react'
import { useSearchParams } from '@/shared/lib/useSearchParams'
import { DEFAULT_FILTERS, parseFilters, writeFilters, type CatalogFilters } from './filters'

export function useCatalogFilters() {
  const [params, update] = useSearchParams()
  const filters = useMemo(() => parseFilters(params), [params])

  const setFilters = useCallback(
    (patch: Partial<CatalogFilters>) =>
      update((next) => writeFilters(next, { ...parseFilters(next), ...patch })),
    [update],
  )

  const resetFilters = useCallback(
    () => update((next) => writeFilters(next, DEFAULT_FILTERS)),
    [update],
  )

  return { filters, setFilters, resetFilters }
}
