import type { CSSProperties, MouseEvent } from 'react'
import type { Movie } from '@/entities/movie'
import { useI18n } from '@/shared/i18n'
import { Poster } from '@/shared/ui/Poster'
import { RatingBadge } from '@/shared/ui/RatingBadge'
import './PosterCard.css'

interface PosterCardProps {
  movie: Movie
  rank?: number
  onOpen: (movie: Movie) => void
}

export function PosterCard({ movie, rank, onOpen }: PosterCardProps) {
  const { t, genre, number } = useI18n()

  function handleClick(event: MouseEvent<HTMLAnchorElement>) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return
    event.preventDefault()
    onOpen(movie)
  }

  return (
    <li
      className="poster-card"
      style={{ '--card-accent': movie.accent ?? 'var(--accent)' } as CSSProperties}
    >
      <a className="poster-card__link" href={`?film=${movie.id}`} onClick={handleClick}>
        <div className="poster-card__media">
          <Poster movie={movie} sizes="(max-width: 480px) 45vw, (max-width: 900px) 30vw, 200px" />
          <div className="poster-card__badges">
            <RatingBadge value={number(movie.rating)} label={t('myRating')} />
            {movie.mediaType === 'series' && (
              <span className="poster-card__type">{t('series')}</span>
            )}
          </div>
          {rank !== undefined && (
            <span className="poster-card__rank" aria-hidden>
              {rank}
            </span>
          )}
        </div>
        <h3 className="poster-card__title">{movie.title}</h3>
        <p className="poster-card__meta">
          {movie.year}
          {movie.genres[0] && ` · ${genre(movie.genres[0])}`}
        </p>
      </a>
    </li>
  )
}
