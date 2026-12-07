import { describe, expect, it, vi } from 'vitest'
import type { Movie } from '../../src/entities/movie/types.ts'
import type { ExecuteDeps } from '../../scripts/lib/execute.ts'
import type { Library } from '../../scripts/lib/library.ts'
import type { TelegramUpdate } from '../../scripts/lib/telegram.ts'
import type { LibraryStore } from './github-store.ts'
import {
  accessDenied,
  handleUpdate,
  parseChatIds,
  SAVED_NOTE,
  type UpdateContext,
} from './handle-update.ts'

const alien: Movie = {
  id: 1,
  mediaType: 'movie',
  title: 'Чужий',
  originalTitle: 'Alien',
  year: 1979,
  director: 'Ridley Scott',
  genres: ['Sci-Fi'],
  rating: 8.9,
  poster: '/a.jpg',
}

const update = (text: string, chatId = 42): TelegramUpdate => ({
  update_id: 1,
  message: { message_id: 7, chat: { id: chatId, type: 'private' }, text },
})

function setup(writeResults: Array<'ok' | 'conflict'> = ['ok']) {
  const library: Library = { movies: [alien], watchlist: [] }
  const store: LibraryStore = {
    read: vi.fn(async () => ({ library, version: 'sha1' })),
    write: vi.fn(async () => writeResults.shift() ?? 'ok'),
  }
  const sendMessage = vi.fn(
    async (_chatId: number | string, _text: string, _replyTo?: number): Promise<unknown> => ({}),
  )
  const telegram = { sendMessage, call: vi.fn(async () => ({})) }
  const deps: ExecuteDeps = { catalog: null, today: '2026-12-07', siteUrl: 'https://x/' }
  const ctx: UpdateContext = {
    allowedChatIds: ['42', '43'],
    telegram: telegram as unknown as UpdateContext['telegram'],
    store,
    deps,
  }
  const replies = () => sendMessage.mock.calls.map((c) => c[1])
  return { ctx, store, telegram, replies }
}

describe('handleUpdate', () => {
  it('commits changes and replies with the saved note', async () => {
    const { ctx, store, replies } = setup()
    await handleUpdate(update('/rate 1 9.5'), ctx)
    expect(store.write).toHaveBeenCalledWith(
      expect.objectContaining({ movies: [expect.objectContaining({ rating: 9.5 })] }),
      'movies: rate #1 Alien → 9.5',
      'sha1',
    )
    expect(replies()[0]).toContain(SAVED_NOTE)
  })

  it('replies without committing for read-only commands', async () => {
    const { ctx, store, replies } = setup()
    await handleUpdate(update('/find alien'), ctx)
    expect(store.write).not.toHaveBeenCalled()
    expect(replies()[0]).toContain('#1 Чужий')
  })

  it('retries on a concurrent commit', async () => {
    const { ctx, store, replies } = setup(['conflict', 'ok'])
    await handleUpdate(update('/rate 1 9'), ctx)
    expect(store.write).toHaveBeenCalledTimes(2)
    expect(replies()).toHaveLength(1)
  })

  it('accepts every allowed chat', async () => {
    const { ctx, replies } = setup()
    await handleUpdate(update('/last', 43), ctx)
    expect(replies()[0]).toContain('#1 Чужий')
  })

  it('tells unknown users their chat id and changes nothing', async () => {
    const { ctx, store, replies } = setup()
    await handleUpdate(update('Шрек 9', 999), ctx)
    expect(store.read).not.toHaveBeenCalled()
    expect(replies()).toEqual([accessDenied(999)])
  })

  it('parses a comma-separated chat id list', () => {
    expect(parseChatIds('123, 456 ,789')).toEqual(['123', '456', '789'])
    expect(parseChatIds('123')).toEqual(['123'])
  })

  it('reports errors to the chat', async () => {
    const { ctx, store, replies } = setup()
    vi.mocked(store.read).mockRejectedValueOnce(new Error('GitHub down'))
    await handleUpdate(update('/last'), ctx)
    expect(replies()[0]).toContain('GitHub down')
  })
})
