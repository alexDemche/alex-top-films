import { useMemo } from 'react'
import type { Title, WatchItem } from '@/entities/movie'
import { PosterGrid } from '@/features/catalog'
import { useI18n } from '@/shared/i18n'
import './Watchlist.css'

interface WatchlistProps {
  items: readonly WatchItem[]
  onOpen: (title: Title) => void
}

/** Titles saved for later via the bot ("потім Назва"), newest first. */
export function Watchlist({ items, onOpen }: WatchlistProps) {
  const { t } = useI18n()
  const sorted = useMemo(
    () =>
      [...items].sort((a, b) => (b.addedAt ?? '').localeCompare(a.addedAt ?? '') || b.id - a.id),
    [items],
  )

  if (sorted.length === 0) {
    return (
      <section className="watchlist container">
        <div className="watchlist__empty">
          <p className="watchlist__empty-title">{t('laterEmpty')}</p>
          <p>{t('laterEmptyHint')}</p>
        </div>
      </section>
    )
  }

  return (
    <section className="watchlist container" aria-label={t('tabLater')}>
      <p className="watchlist__intro">{t('laterIntro')}</p>
      <PosterGrid movies={sorted} ranked={false} onOpen={onOpen} />
    </section>
  )
}
