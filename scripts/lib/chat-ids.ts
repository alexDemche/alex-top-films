/**
 * Allowed chats from env: TELEGRAM_CHAT_ID (may be "111,222") plus any
 * TELEGRAM_CHAT_ID_2, TELEGRAM_CHAT_ID_3… Deduplicated, order kept.
 */
export function collectChatIds(env: Record<string, string | undefined>): string[] {
  const keys = Object.keys(env)
    .filter((key) => /^TELEGRAM_CHAT_ID(_\w+)?$/.test(key))
    .sort((a, b) =>
      a === 'TELEGRAM_CHAT_ID' ? -1 : b === 'TELEGRAM_CHAT_ID' ? 1 : a.localeCompare(b),
    )
  const ids = keys.flatMap((key) => (env[key] ?? '').split(/[\s,]+/)).filter(Boolean)
  return [...new Set(ids)]
}
