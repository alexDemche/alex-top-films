import { useSearchParams } from '@/shared/lib/useSearchParams'

export type ListView = 'watched' | 'later'

/** Which list is shown: `?list=later` → watch later, otherwise watched. */
export function useListView(): ListView {
  const [params] = useSearchParams()
  return params.get('list') === 'later' ? 'later' : 'watched'
}
