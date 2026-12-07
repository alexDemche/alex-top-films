import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { imageUrl, isRated, type Title } from '@/entities/movie'
import { useI18n } from '@/shared/i18n'
import { CloseIcon, ExternalIcon, ShareIcon } from '@/shared/ui/icons'
import { Poster } from '@/shared/ui/Poster'
import { RatingBadge } from '@/shared/ui/RatingBadge'
import { shareTitle } from './share'
import './MovieDialog.css'

interface MovieDialogProps {
  movie: Title | null
  onClose: () => void
}

export function MovieDialog({ movie, onClose }: MovieDialogProps) {
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (movie && !dialog.open) dialog.showModal()
    if (!movie && dialog.open) dialog.close()
  }, [movie])

  return (
    <dialog
      ref={ref}
      className="movie-dialog"
      aria-labelledby="movie-dialog-title"
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      {movie && <MovieDetails key={movie.id} movie={movie} onClose={onClose} />}
    </dialog>
  )
}

function MovieDetails({ movie, onClose }: { movie: Title; onClose: () => void }) {
  const { t, genre, number, language } = useI18n()
  const [copied, setCopied] = useState(false)
  const overview = movie.overview?.[language] ?? movie.overview?.en ?? movie.overview?.uk

  useEffect(() => {
    if (!copied) return
    const id = window.setTimeout(() => setCopied(false), 2000)
    return () => window.clearTimeout(id)
  }, [copied])

  async function handleShare() {
    if ((await shareTitle(movie)) === 'copied') setCopied(true)
  }

  const tmdbUrl = movie.tmdbId
    ? `https://www.themoviedb.org/${movie.mediaType === 'series' ? 'tv' : 'movie'}/${movie.tmdbId}`
    : null

  return (
    <article
      className="movie-dialog__content"
      style={{ '--dlg-accent': movie.accent ?? 'var(--accent)' } as CSSProperties}
    >
      <img
        className="movie-dialog__backdrop"
        src={imageUrl(movie.backdrop ?? movie.poster, movie.backdrop ? 'w1280' : 'w500')}
        alt=""
        aria-hidden
      />
      <button
        type="button"
        className="movie-dialog__close"
        onClick={onClose}
        aria-label={t('close')}
      >
        <CloseIcon />
      </button>

      <div className="movie-dialog__layout">
        <Poster
          movie={movie}
          sizes="(max-width: 640px) 50vw, 280px"
          className="movie-dialog__poster"
          priority
        />

        <div className="movie-dialog__body">
          <p className="movie-dialog__eyebrow">
            {t(movie.mediaType)} · {movie.year}
            {!isRated(movie) && <> · {t('tabLater')}</>}
          </p>
          <h2 id="movie-dialog-title" className="movie-dialog__title">
            {movie.title}
          </h2>
          {movie.originalTitle !== movie.title && (
            <p className="movie-dialog__original">{movie.originalTitle}</p>
          )}

          <div className="movie-dialog__ratings">
            {isRated(movie) && (
              <RatingBadge value={number(movie.rating)} label={t('myRating')} size="lg" />
            )}
            {movie.imdbRating !== undefined && (
              <RatingBadge
                value={number(movie.imdbRating)}
                label={t('imdb')}
                variant="imdb"
                size="lg"
              />
            )}
          </div>

          <dl className="movie-dialog__facts">
            <div>
              <dt>{t(movie.mediaType === 'series' ? 'creator' : 'director')}</dt>
              <dd>{movie.director}</dd>
            </div>
          </dl>

          <ul className="movie-dialog__genres">
            {movie.genres.map((g) => (
              <li key={g} className="chip">
                {genre(g)}
              </li>
            ))}
          </ul>

          {movie.note && (
            <figure className="movie-dialog__note">
              <figcaption>{t(isRated(movie) ? 'note' : 'laterNote')}</figcaption>
              <blockquote>{movie.note}</blockquote>
            </figure>
          )}

          {overview && <p className="movie-dialog__overview">{overview}</p>}

          <div className="movie-dialog__actions">
            <button type="button" className="btn btn--primary" onClick={handleShare}>
              <ShareIcon />
              {copied ? t('shareCopied') : t('share')}
            </button>
            {movie.imdbId && (
              <a
                className="btn"
                href={`https://www.imdb.com/title/${movie.imdbId}/`}
                target="_blank"
                rel="noreferrer"
              >
                {t('openImdb')} <ExternalIcon width={14} height={14} />
              </a>
            )}
            {tmdbUrl && (
              <a className="btn" href={tmdbUrl} target="_blank" rel="noreferrer">
                {t('openTmdb')} <ExternalIcon width={14} height={14} />
              </a>
            )}
          </div>
        </div>
      </div>
    </article>
  )
}
