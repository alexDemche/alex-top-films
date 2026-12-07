import { LANGUAGES, useI18n } from '@/shared/i18n'
import { cx } from '@/shared/lib/cx'
import './SiteHeader.css'

export function SiteHeader() {
  const { t, language, setLanguage } = useI18n()

  return (
    <header className="site-header">
      <div className="container site-header__inner">
        <a className="site-header__logo" href={import.meta.env.BASE_URL}>
          <span className="site-header__logo-mark" aria-hidden />
          {t('siteTitle')}
        </a>
        <div className="lang-switch" role="group" aria-label={t('languageAria')}>
          {LANGUAGES.map((lang) => (
            <button
              key={lang}
              type="button"
              className={cx('lang-switch__btn', lang === language && 'is-active')}
              aria-pressed={lang === language}
              onClick={() => setLanguage(lang)}
            >
              {lang === 'uk' ? 'UA' : 'EN'}
            </button>
          ))}
        </div>
      </div>
    </header>
  )
}
