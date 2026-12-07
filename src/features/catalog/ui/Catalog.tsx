import { useMemo, useState } from 'react'
import type { Movie, Title } from '@/entities/movie'
import { useI18n } from '@/shared/i18n'
import { hasActiveFilters } from '../model/filters'
import { filterMovies, getFacets } from '../model/filterMovies'
import { useCatalogFilters } from '../model/useCatalogFilters'
import { FilterPanel } from './FilterPanel'
import { PosterGrid } from './PosterGrid'
import { Toolbar } from './Toolbar'
import './Catalog.css'

interface CatalogProps {
  movies: readonly Movie[]
  onOpen: (movie: Title) => void
}

export function Catalog({ movies, onOpen }: CatalogProps) {
  const { t, language } = useI18n()
  const { filters, setFilters, resetFilters } = useCatalogFilters()
  const facets = useMemo(() => getFacets(movies), [movies])
  const results = useMemo(
    () => filterMovies(movies, filters, language),
    [movies, filters, language],
  )

  const activePanelFilters = [filters.genre, filters.decade, filters.top].filter(
    (v) => v !== null,
  ).length
  const [panelOpen, setPanelOpen] = useState(activePanelFilters > 0)
  const isFiltered = hasActiveFilters(filters)

  return (
    <section className="catalog container" aria-label={t('filters')}>
      <div className="catalog__bar">
        <Toolbar
          filters={filters}
          onChange={setFilters}
          panelOpen={panelOpen}
          onTogglePanel={() => setPanelOpen((open) => !open)}
          activePanelFilters={activePanelFilters}
        />
      </div>
      {panelOpen && (
        <FilterPanel
          facets={facets}
          filters={filters}
          onChange={setFilters}
          onClose={() => setPanelOpen(false)}
        />
      )}

      <div className="catalog__summary" aria-live="polite">
        <span>{t('results', { n: results.length, total: movies.length })}</span>
        {isFiltered && (
          <button type="button" className="catalog__reset" onClick={resetFilters}>
            {t('reset')}
          </button>
        )}
      </div>

      {results.length > 0 ? (
        // Remount on filter change so "show more" resets to the first page.
        <PosterGrid
          key={JSON.stringify(filters)}
          movies={results}
          ranked={filters.top !== null}
          onOpen={onOpen}
        />
      ) : (
        <div className="catalog__empty">
          <p className="catalog__empty-title">{t('empty')}</p>
          <p>{t('emptyHint')}</p>
          <button type="button" className="btn" onClick={resetFilters}>
            {t('reset')}
          </button>
        </div>
      )}
    </section>
  )
}
