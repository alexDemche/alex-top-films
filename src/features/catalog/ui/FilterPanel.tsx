import type { Genre } from '@/entities/movie'
import { useI18n } from '@/shared/i18n'
import { TOP_LIMITS, type CatalogFilters } from '../model/filters'
import type { CatalogFacets } from '../model/filterMovies'
import './FilterPanel.css'

interface FilterPanelProps {
  facets: CatalogFacets
  filters: CatalogFilters
  onChange: (patch: Partial<CatalogFilters>) => void
}

export function FilterPanel({ facets, filters, onChange }: FilterPanelProps) {
  const { t, genre: genreLabel } = useI18n()

  const toggleGenre = (g: Genre) => onChange({ genre: filters.genre === g ? null : g })
  const toggleDecade = (d: number) => onChange({ decade: filters.decade === d ? null : d })
  const toggleTop = (n: number) => onChange({ top: filters.top === n ? null : n })

  return (
    <div id="filter-panel" className="filter-panel">
      <fieldset className="filter-panel__group">
        <legend>{t('genres')}</legend>
        <div className="filter-panel__chips">
          {facets.genres.map(({ genre, count }) => (
            <button
              key={genre}
              type="button"
              className="chip"
              aria-pressed={filters.genre === genre}
              onClick={() => toggleGenre(genre)}
            >
              {genreLabel(genre)}
              <span className="chip__count">{count}</span>
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset className="filter-panel__group">
        <legend>{t('decades')}</legend>
        <div className="filter-panel__chips">
          {facets.decades.map(({ decade, count }) => (
            <button
              key={decade}
              type="button"
              className="chip"
              aria-pressed={filters.decade === decade}
              onClick={() => toggleDecade(decade)}
            >
              {t('decadeLabel', { d: decade })}
              <span className="chip__count">{count}</span>
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset className="filter-panel__group">
        <legend>{t('top')}</legend>
        <div className="filter-panel__chips">
          {TOP_LIMITS.map((n) => (
            <button
              key={n}
              type="button"
              className="chip"
              aria-pressed={filters.top === n}
              onClick={() => toggleTop(n)}
            >
              {t('topN', { n })}
            </button>
          ))}
        </div>
      </fieldset>
    </div>
  )
}
