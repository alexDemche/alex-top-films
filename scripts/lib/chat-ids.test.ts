import { describe, expect, it } from 'vitest'
import { collectChatIds } from './chat-ids.ts'

describe('collectChatIds', () => {
  it('merges the main id, numbered ids and comma lists', () => {
    expect(
      collectChatIds({
        TELEGRAM_CHAT_ID_2: '222',
        TELEGRAM_CHAT_ID: '111, 333',
        TELEGRAM_CHAT_ID_3: '111',
        TELEGRAM_BOT_TOKEN: 'x',
        OTHER: '999',
      }),
    ).toEqual(['111', '333', '222'])
  })

  it('returns nothing when unset', () => {
    expect(collectChatIds({ TELEGRAM_CHAT_ID: '' })).toEqual([])
  })
})
