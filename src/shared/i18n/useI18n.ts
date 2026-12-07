import { useCallback, useEffect } from 'react'
import { GENRE_LABELS, type Genre } from '@/entities/movie'
import { MESSAGES, type MessageKey } from './strings'
import { usePrefs } from './usePrefs'

type Params = Record<string, string | number>

export function useI18n() {
  const language = usePrefs((s) => s.language)
  const setLanguage = usePrefs((s) => s.setLanguage)

  useEffect(() => {
    document.documentElement.lang = language
  }, [language])

  const t = useCallback(
    (key: MessageKey, params?: Params) => {
      const template = MESSAGES[language][key]
      if (!params) return template
      return template.replace(/\{(\w+)\}/g, (_, name: string) => String(params[name] ?? ''))
    },
    [language],
  )

  const genre = useCallback((g: Genre) => GENRE_LABELS[g][language], [language])

  const number = useCallback(
    (n: number, digits = 1) =>
      n.toLocaleString(language === 'uk' ? 'uk-UA' : 'en-US', {
        minimumFractionDigits: digits,
        maximumFractionDigits: digits,
      }),
    [language],
  )

  return { language, setLanguage, t, genre, number }
}
