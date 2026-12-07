import { useMemo } from 'react'
import { movies } from '@/data/movies'
import { Catalog, getStats } from '@/features/catalog'
import { MovieDialog, useSelectedMovie } from '@/features/movie-details'
import { Spotlight } from '@/features/spotlight/Spotlight'
import { useI18n } from '@/shared/i18n'
import { useDocumentMeta } from '@/shared/lib/useDocumentMeta'
import { Hero } from '@/widgets/hero/Hero'
import { SiteHeader } from '@/widgets/site-header/SiteHeader'
import './App.css'

export function App() {
  const { t, number } = useI18n()
  const stats = useMemo(() => getStats(movies), [])
  const { movie: selected, open, close } = useSelectedMovie(movies)

  useDocumentMeta(
    selected ? `${selected.title} (${selected.year}) · ${t('siteTitle')}` : t('siteTitle'),
    selected
      ? `${selected.title} / ${selected.originalTitle}. ${t('myRating')}: ${number(selected.rating)}/10`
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
          <Catalog movies={movies} onOpen={open} />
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
