/** Canonical genre keys stored in movies.json. Labels live in i18n. */
export const GENRES = [
  'Action',
  'Adventure',
  'Animation',
  'Comedy',
  'Crime',
  'Documentary',
  'Drama',
  'Family',
  'Fantasy',
  'History',
  'Horror',
  'Music',
  'Mystery',
  'Romance',
  'Sci-Fi',
  'Thriller',
  'War',
  'Western',
] as const

export type Genre = (typeof GENRES)[number]

export const GENRE_LABELS: Record<Genre, { uk: string; en: string }> = {
  Action: { uk: 'Бойовик', en: 'Action' },
  Adventure: { uk: 'Пригоди', en: 'Adventure' },
  Animation: { uk: 'Анімація', en: 'Animation' },
  Comedy: { uk: 'Комедія', en: 'Comedy' },
  Crime: { uk: 'Кримінал', en: 'Crime' },
  Documentary: { uk: 'Документальний', en: 'Documentary' },
  Drama: { uk: 'Драма', en: 'Drama' },
  Family: { uk: 'Сімейний', en: 'Family' },
  Fantasy: { uk: 'Фентезі', en: 'Fantasy' },
  History: { uk: 'Історичний', en: 'History' },
  Horror: { uk: 'Жахи', en: 'Horror' },
  Music: { uk: 'Музика', en: 'Music' },
  Mystery: { uk: 'Детектив', en: 'Mystery' },
  Romance: { uk: 'Мелодрама', en: 'Romance' },
  'Sci-Fi': { uk: 'Фантастика', en: 'Sci-Fi' },
  Thriller: { uk: 'Трилер', en: 'Thriller' },
  War: { uk: 'Воєнний', en: 'War' },
  Western: { uk: 'Вестерн', en: 'Western' },
}
