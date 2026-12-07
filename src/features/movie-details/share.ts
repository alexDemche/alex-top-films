import type { Title } from '@/entities/movie'
import { titleParam } from './titleParam'

export function titleUrl(title: Title): string {
  const url = new URL(import.meta.env.BASE_URL, window.location.origin)
  url.searchParams.set(titleParam(title), String(title.id))
  return url.toString()
}

/** Native share sheet when available, otherwise copy to clipboard. */
export async function shareTitle(title: Title): Promise<'shared' | 'copied' | 'failed'> {
  const url = titleUrl(title)
  if (navigator.share) {
    try {
      await navigator.share({ title: `${title.title} (${title.year})`, url })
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
