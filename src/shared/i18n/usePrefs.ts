import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { Language } from './strings'

interface PrefsState {
  language: Language
  setLanguage: (language: Language) => void
}

/** User preferences that persist across visits. Filters live in the URL instead. */
export const usePrefs = create<PrefsState>()(
  persist(
    (set) => ({
      language: 'uk',
      setLanguage: (language) => set({ language }),
    }),
    {
      name: 'alex-top-films',
      version: 4,
      partialize: ({ language }) => ({ language }),
      migrate: (state) => {
        const language = (state as { language?: unknown } | null)?.language
        return { language: language === 'en' ? 'en' : 'uk' } as PrefsState
      },
    },
  ),
)
