import { useMemo } from 'react'
import { isRated } from '@/entities/movie'
import { movies, watchlist } from '@/data/movies'
import { Catalog, getStats } from '@/features/catalog'
import { MovieDialog, useSelectedTitle } from '@/features/movie-details'
import { Spotlight } from '@/features/spotlight/Spotlight'
import { Watchlist } from '@/features/watchlist/Watchlist'
import { useI18n } from '@/shared/i18n'
import { useDocumentMeta } from '@/shared/lib/useDocumentMeta'
import { Hero } from '@/widgets/hero/Hero'
import { ListTabs } from '@/widgets/list-tabs/ListTabs'
import { useListView } from '@/widgets/list-tabs/useListView'
import { SiteHeader } from '@/widgets/site-header/SiteHeader'
import './App.css'

export function App() {
  const { t, number } = useI18n()
  const stats = useMemo(() => getStats(movies), [])
  const view = useListView()
  const { title: selected, open, close } = useSelectedTitle(movies, watchlist)

  useDocumentMeta(
    selected ? `${selected.title} (${selected.year}) · ${t('siteTitle')}` : t('siteTitle'),
    selected
      ? `${selected.title} / ${selected.originalTitle}.${isRated(selected) ? ` ${t('myRating')}: ${number(selected.rating)}/10` : ''}`
      : t('tagline'),
  )

  return (
    <>
      <a className="skip-link" href="#catalog">
        {t('skipToCatalog')}
      </a>
      <SiteHeader />
      <main>
        <Hero stats={stats} />
        <Spotlight movies={movies} onOpen={open} />
        <div id="catalog">
          <ListTabs view={view} counts={{ watched: movies.length, later: watchlist.length }} />
          {view === 'later' ? (
            <Watchlist items={watchlist} onOpen={open} />
          ) : (
            <Catalog movies={movies} onOpen={open} />
          )}
        </div>
      </main>
      <footer className="site-footer container">
        <div>
          <p>{t('footer')}</p>
          <p className="site-footer__attribution">
            <a href="https://www.themoviedb.org/" target="_blank" rel="noreferrer">
              {t('tmdbAttribution')}
            </a>
          </p>
        </div>
        <a href="https://github.com/alexDemche/alex-top-films" target="_blank" rel="noreferrer">
          GitHub
        </a>
      </footer>
      <MovieDialog movie={selected} onClose={close} />
    </>
  )
}
