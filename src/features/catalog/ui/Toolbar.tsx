import type { Kind } from '@/entities/movie'
import { useI18n } from '@/shared/i18n'
import { cx } from '@/shared/lib/cx'
import { CloseIcon, FilterIcon, SearchIcon } from '@/shared/ui/icons'
import { SORT_KEYS, type CatalogFilters, type SortKey } from '../model/filters'
import './Toolbar.css'

const MEDIA_OPTIONS = [
  { value: null, key: 'media_all' },
  { value: 'movie', key: 'media_movie' },
  { value: 'series', key: 'media_series' },
  { value: 'cartoon', key: 'media_cartoon' },
] as const satisfies ReadonlyArray<{ value: Kind | null; key: string }>

const SORT_LABELS = {
  rating: 'sort_rating',
  imdb: 'sort_imdb',
  added: 'sort_added',
  'year-desc': 'sort_year_desc',
  'year-asc': 'sort_year_asc',
  title: 'sort_title',
} as const satisfies Record<SortKey, string>

interface ToolbarProps {
  filters: CatalogFilters
  onChange: (patch: Partial<CatalogFilters>) => void
  panelOpen: boolean
  onTogglePanel: () => void
  activePanelFilters: number
}

export function Toolbar({
  filters,
  onChange,
  panelOpen,
  onTogglePanel,
  activePanelFilters,
}: ToolbarProps) {
  const { t } = useI18n()
  const sortLocked = filters.top !== null

  return (
    <div className="toolbar">
      <label className="toolbar__search">
        <SearchIcon className="toolbar__search-icon" />
        <span className="visually-hidden">{t('searchAria')}</span>
        <input
          type="search"
          value={filters.q}
          placeholder={t('searchPlaceholder')}
          onChange={(e) => onChange({ q: e.target.value })}
          enterKeyHint="search"
          autoComplete="off"
        />
        {filters.q && (
          <button
            type="button"
            className="toolbar__clear"
            onClick={() => onChange({ q: '' })}
            aria-label={t('clearSearch')}
          >
            <CloseIcon width={16} height={16} />
          </button>
        )}
      </label>

      <div className="segmented" role="group" aria-label={t('mediaAria')}>
        {MEDIA_OPTIONS.map((opt) => (
          <button
            key={opt.key}
            type="button"
            className="segmented__btn"
            aria-pressed={filters.type === opt.value}
            onClick={() => onChange({ type: opt.value })}
          >
            {t(opt.key)}
          </button>
        ))}
      </div>

      <div className="toolbar__end">
        <select
          className="toolbar__select"
          value={sortLocked ? 'rating' : filters.sort}
          onChange={(e) => onChange({ sort: e.target.value as SortKey })}
          aria-label={t('sortAria')}
          disabled={sortLocked}
          title={sortLocked ? t('sortLockedHint') : undefined}
        >
          {SORT_KEYS.map((key) => (
            <option key={key} value={key}>
              {t(SORT_LABELS[key])}
            </option>
          ))}
        </select>

        <button
          type="button"
          className={cx('btn', 'toolbar__filters', panelOpen && 'is-open')}
          aria-expanded={panelOpen}
          aria-controls="filter-panel"
          onClick={onTogglePanel}
        >
          <FilterIcon />
          {t('filters')}
          {activePanelFilters > 0 && <span className="toolbar__badge">{activePanelFilters}</span>}
        </button>
      </div>
    </div>
  )
}
