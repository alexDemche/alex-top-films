import { cx } from '@/shared/lib/cx'
import { StarIcon } from './icons'
import './RatingBadge.css'

interface RatingBadgeProps {
  value: string
  label: string
  variant?: 'mine' | 'imdb'
  size?: 'sm' | 'lg'
}

export function RatingBadge({ value, label, variant = 'mine', size = 'sm' }: RatingBadgeProps) {
  return (
    <span
      className={cx('rating', `rating--${variant}`, `rating--${size}`)}
      title={label}
      aria-label={`${label}: ${value}`}
    >
      {variant === 'mine' ? (
        <StarIcon className="rating__icon" />
      ) : (
        <span className="rating__tag">IMDb</span>
      )}
      <span className="rating__value">{value}</span>
    </span>
  )
}
