import { useMemo, useState, type CSSProperties } from 'react'
import { imageUrl, type Movie } from '@/entities/movie'
import { useI18n } from '@/shared/i18n'
import { ShuffleIcon } from '@/shared/ui/icons'
import { Poster } from '@/shared/ui/Poster'
import { RatingBadge } from '@/shared/ui/RatingBadge'
import { filmOfTheDay, randomOther, spotlightPool } from './pickSpotlight'
import './Spotlight.css'

interface SpotlightProps {
  movies: readonly Movie[]
  onOpen: (movie: Movie) => void
}

export function Spotlight({ movies, onOpen }: SpotlightProps) {
  const { t, genre, number, language } = useI18n()
  const pool = useMemo(() => spotlightPool(movies), [movies])
  const [pickedId, setPickedId] = useState<number | null>(null)
  const movie = pool.find((m) => m.id === pickedId) ?? filmOfTheDay(pool)

  if (!movie) return null

  const backdrop = imageUrl(movie.backdrop ?? movie.poster, movie.backdrop ? 'w1280' : 'w500')
  const blurb = movie.note ?? movie.overview?.[language]

  return (
    <section
      className="spotlight container"
      aria-label={t('spotlight')}
      style={{ '--spot-accent': movie.accent ?? 'var(--accent)' } as CSSProperties}
    >
      <div className="spotlight__card" key={movie.id}>
        <img className="spotlight__backdrop" src={backdrop} alt="" aria-hidden />
        <button type="button" className="spotlight__poster" onClick={() => onOpen(movie)}>
          <Poster movie={movie} sizes="(max-width: 640px) 40vw, 240px" priority />
          <span className="visually-hidden">{t('spotlightOpen')}</span>
        </button>
        <div className="spotlight__body">
          <p className="spotlight__eyebrow">{t('spotlight')}</p>
          <h2 className="spotlight__title">{movie.title}</h2>
          <p className="spotlight__meta">
            {movie.originalTitle !== movie.title && <span>{movie.originalTitle}</span>}
            <span>{movie.year}</span>
            <span>{movie.director}</span>
          </p>
          <div className="spotlight__ratings">
            <RatingBadge value={number(movie.rating)} label={t('myRating')} size="lg" />
            {movie.imdbRating !== undefined && (
              <RatingBadge
                value={number(movie.imdbRating)}
                label={t('imdb')}
                variant="imdb"
                size="lg"
              />
            )}
            <span className="spotlight__genres">{movie.genres.map(genre).join(' · ')}</span>
          </div>
          {blurb && <blockquote className="spotlight__note">{blurb}</blockquote>}
          <div className="spotlight__actions">
            <button type="button" className="btn btn--primary" onClick={() => onOpen(movie)}>
              {t('spotlightOpen')}
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => setPickedId(randomOther(pool, movie.id)?.id ?? null)}
            >
              <ShuffleIcon />
              {t('spotlightShuffle')}
            </button>
          </div>
        </div>
      </div>
    </section>
  )
}
