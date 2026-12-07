import { useState } from 'react'
import type { Movie } from '@/entities/movie'
import { useI18n } from '@/shared/i18n'
import { PosterCard } from './PosterCard'

const PAGE_SIZE = 24

interface PosterGridProps {
  movies: readonly Movie[]
  ranked: boolean
  onOpen: (movie: Movie) => void
}

export function PosterGrid({ movies, ranked, onOpen }: PosterGridProps) {
  const { t } = useI18n()
  const [visible, setVisible] = useState(PAGE_SIZE)

  return (
    <>
      <ul className="poster-grid">
        {movies.slice(0, visible).map((movie, index) => (
          <PosterCard
            key={movie.id}
            movie={movie}
            rank={ranked ? index + 1 : undefined}
            onOpen={onOpen}
          />
        ))}
      </ul>
      {visible < movies.length && (
        <div className="poster-grid__more">
          <button type="button" className="btn" onClick={() => setVisible((v) => v + PAGE_SIZE)}>
            {t('showMore')} ({movies.length - visible})
          </button>
        </div>
      )}
    </>
  )
}
