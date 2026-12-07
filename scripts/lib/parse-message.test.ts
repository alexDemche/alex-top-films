import { describe, expect, it } from 'vitest'
import { parseMessage } from './parse-message.ts'

describe('parseMessage: add', () => {
  it.each([
    ['Interstellar 9', { query: 'Interstellar', rating: 9 }],
    ['Інтерстеллар 9,5', { query: 'Інтерстеллар', rating: 9.5 }],
    ['Interstellar 9/10', { query: 'Interstellar', rating: 9 }],
    [
      'Інтерстеллар 2014 9 — космос і батьківська любов',
      { query: 'Інтерстеллар', year: 2014, rating: 9, note: 'космос і батьківська любов' },
    ],
    ['Alien (1979) 8.9 | класика', { query: 'Alien', year: 1979, rating: 8.9, note: 'класика' }],
    ['Matrix 9\nКращий кіберпанк', { query: 'Matrix', rating: 9, note: 'Кращий кіберпанк' }],
    ['1917 8.5', { query: '1917', rating: 8.5 }],
    ['1917 2019 8.5', { query: '1917', year: 2019, rating: 8.5 }],
    ['Spider-Man 7', { query: 'Spider-Man', rating: 7 }],
    ['Термінатор 2 частина 9.1 бал', { query: 'Термінатор 2 частина', rating: 9.1 }],
    ['Чужий 8 балів — класика', { query: 'Чужий', rating: 8, note: 'класика' }],
    [
      'Blade Runner 2049 8.5 - атмосфера',
      { query: 'Blade Runner', year: 2049, rating: 8.5, note: 'атмосфера' },
    ],
  ])('%s', (input, expected) => {
    expect(parseMessage(input)).toEqual({ kind: 'add', ...expected })
  })

  it('detects series by prefix or command', () => {
    expect(parseMessage('серіал Lost 9 — острів')).toEqual({
      kind: 'add',
      query: 'Lost',
      rating: 9,
      note: 'острів',
      mediaType: 'series',
    })
    expect(parseMessage('/series@my_bot Dark 9.5')).toEqual({
      kind: 'add',
      query: 'Dark',
      rating: 9.5,
      mediaType: 'series',
    })
  })

  it('extracts IMDb and TMDB links', () => {
    expect(parseMessage('https://www.imdb.com/title/tt0816692/ 9')).toEqual({
      kind: 'add',
      query: '',
      rating: 9,
      imdbId: 'tt0816692',
    })
    expect(parseMessage('https://www.themoviedb.org/tv/1399-game-of-thrones 9.5 — зима')).toEqual({
      kind: 'add',
      query: '',
      rating: 9.5,
      note: 'зима',
      tmdb: { type: 'tv', id: 1399 },
      mediaType: 'series',
    })
  })

  it('rejects messages without a valid rating', () => {
    expect(parseMessage('Interstellar').kind).toBe('error')
    expect(parseMessage('Interstellar 11').kind).toBe('error')
  })
})

describe('parseMessage: commands', () => {
  it('parses management commands', () => {
    expect(parseMessage('/rate 12 8,5')).toEqual({ kind: 'rate', id: 12, rating: 8.5 })
    expect(parseMessage('/note #12 Дуже атмосферно')).toEqual({
      kind: 'note',
      id: 12,
      note: 'Дуже атмосферно',
    })
    expect(parseMessage('/remove 7')).toEqual({ kind: 'remove', id: 7, confirmed: false })
    expect(parseMessage('/remove 7 так')).toEqual({ kind: 'remove', id: 7, confirmed: true })
    expect(parseMessage('/find nolan')).toEqual({ kind: 'find', query: 'nolan' })
    expect(parseMessage('/last')).toEqual({ kind: 'last' })
    expect(parseMessage('/start')).toEqual({ kind: 'help' })
  })

  it('reports bad command arguments', () => {
    expect(parseMessage('/rate 12').kind).toBe('error')
    expect(parseMessage('/remove abc').kind).toBe('error')
    expect(parseMessage('/wat').kind).toBe('error')
  })
})

describe('parseMessage: watch later', () => {
  it('adds to the watch-later list', () => {
    expect(parseMessage('потім Дюна')).toEqual({ kind: 'later-add', query: 'Дюна' })
    expect(parseMessage('Подивитись потім: Дюна: Частина друга — радили друзі')).toEqual({
      kind: 'later-add',
      query: 'Дюна: Частина друга',
      note: 'радили друзі',
    })
    expect(parseMessage('/later серіал Dark 2017')).toEqual({
      kind: 'later-add',
      query: 'Dark',
      year: 2017,
      mediaType: 'series',
    })
    expect(parseMessage('потім Spider-Man')).toEqual({ kind: 'later-add', query: 'Spider-Man' })
  })

  it('lists, removes and marks as watched', () => {
    expect(parseMessage('/later')).toEqual({ kind: 'later-list' })
    expect(parseMessage('👀 Подивитись потім')).toEqual({ kind: 'later-list' })
    expect(parseMessage('/unlater 3')).toEqual({ kind: 'later-remove', id: 3 })
    expect(parseMessage('/seen 3 9.5 — шедевр')).toEqual({
      kind: 'seen',
      id: 3,
      rating: 9.5,
      note: 'шедевр',
    })
    expect(parseMessage('/seen 3 8')).toEqual({ kind: 'seen', id: 3, rating: 8 })
    expect(parseMessage('/seen 3').kind).toBe('error')
  })

  it('maps keyboard buttons', () => {
    expect(parseMessage('📖 Як додати')).toEqual({ kind: 'help' })
    expect(parseMessage('🕐 Останні')).toEqual({ kind: 'last' })
    expect(parseMessage('🌐 Сайт')).toEqual({ kind: 'site' })
  })
})

describe('parseMessage: cartoons', () => {
  it('detects cartoon prefixes', () => {
    expect(parseMessage('мультик Шрек 9')).toEqual({
      kind: 'add',
      query: 'Шрек',
      rating: 9,
      animated: true,
    })
    expect(parseMessage('мультсеріал Гравіті Фолз 9.5 — шедевр')).toEqual({
      kind: 'add',
      query: 'Гравіті Фолз',
      rating: 9.5,
      note: 'шедевр',
      mediaType: 'series',
      animated: true,
    })
    expect(parseMessage('потім мультфільм Вперед і вгору')).toEqual({
      kind: 'later-add',
      query: 'Вперед і вгору',
      mediaType: 'movie',
      animated: true,
    })
  })

  it('does not treat titles starting with "мульт" as a prefix', () => {
    expect(parseMessage('Мультивсесвіт 8')).toEqual({
      kind: 'add',
      query: 'Мультивсесвіт',
      rating: 8,
    })
  })
})
