import { useState } from 'react'
import { imageUrl, type Movie } from '@/entities/movie'
import { cx } from '@/shared/lib/cx'
import './Poster.css'

const SRCSET_WIDTHS = [185, 342, 500, 780] as const

interface PosterProps {
  movie: Pick<Movie, 'poster' | 'title'>
  sizes: string
  className?: string
  priority?: boolean
}

/** 2:3 poster with responsive srcset and a typographic fallback. */
export function Poster({ movie, sizes, className, priority = false }: PosterProps) {
  const [failed, setFailed] = useState(false)
  const isTmdb = movie.poster.startsWith('/')

  return (
    <div className={cx('poster', className)}>
      {failed ? (
        <div className="poster__fallback" aria-hidden>
          {movie.title.charAt(0)}
        </div>
      ) : (
        <img
          className="poster__img"
          src={imageUrl(movie.poster, 'w342')}
          srcSet={
            isTmdb
              ? SRCSET_WIDTHS.map((w) => `${imageUrl(movie.poster, `w${w}`)} ${w}w`).join(', ')
              : undefined
          }
          sizes={sizes}
          width={342}
          height={513}
          alt=""
          loading={priority ? 'eager' : 'lazy'}
          fetchPriority={priority ? 'high' : 'auto'}
          decoding="async"
          onError={() => setFailed(true)}
        />
      )}
    </div>
  )
}
