import type { CatalogStats } from '@/features/catalog/model/filterMovies'
import { useI18n } from '@/shared/i18n'
import './Hero.css'

export function Hero({ stats }: { stats: CatalogStats }) {
  const { t, number } = useI18n()

  const items = [
    { value: String(stats.total), label: t('statsTitles') },
    { value: String(stats.movies), label: t('statsMovies') },
    { value: String(stats.series), label: t('statsSeries') },
    { value: String(stats.cartoons), label: t('statsCartoons') },
    { value: number(stats.averageRating), label: t('statsAvg') },
  ]

  return (
    <section className="hero container" aria-labelledby="hero-title">
      <h1 id="hero-title" className="hero__title">
        <span>Alex</span> <span className="hero__title-accent">and</span> <span>Julya</span>{' '}
        <span className="hero__title-accent">top</span> <span>films</span>
      </h1>
      <p className="hero__tagline">{t('tagline')}</p>
      <dl className="hero__stats">
        {items.map((item) => (
          <div key={item.label} className="hero__stat">
            <dt>{item.label}</dt>
            <dd>{item.value}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}
