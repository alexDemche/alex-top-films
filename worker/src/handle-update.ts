import { execute, type ExecuteDeps } from '../../scripts/lib/execute.ts'
import { parseMessage } from '../../scripts/lib/parse-message.ts'
import type { TelegramApi, TelegramUpdate } from '../../scripts/lib/telegram.ts'
import type { LibraryStore } from './github-store.ts'

export interface UpdateContext {
  /** Chats allowed to change the lists (owner, partner…). */
  allowedChatIds: readonly string[]
  telegram: Pick<TelegramApi, 'sendMessage' | 'call'>
  store: LibraryStore
  deps: ExecuteDeps
  log?: (message: string) => void
}

const MAX_ATTEMPTS = 3

export const accessDenied = (chatId: number) =>
  `🔒 Це приватний бот: додавати фільми можуть лише його власники.\nТвій chat id: ${chatId}\nПерешли цей номер власнику бота, щоб отримати доступ.`

/** "123, 456" → ["123", "456"] */
export const parseChatIds = (value: string) =>
  value
    .split(/[\s,]+/)
    .map((id) => id.trim())
    .filter(Boolean)
export const SAVED_NOTE = '⏳ На сайті зʼявиться за 1–2 хв.'

/** Handles one Telegram update: run the command, commit if it changed data, reply. */
export async function handleUpdate(update: TelegramUpdate, ctx: UpdateContext): Promise<void> {
  const message = update.message
  if (!message?.text) return
  if (!ctx.allowedChatIds.includes(String(message.chat.id))) {
    ctx.log?.(`Unauthorized chat ${message.chat.id}`)
    // Tell people their id so the owner can add them; groups are ignored to avoid noise.
    if (message.chat.type === 'private') {
      await ctx.telegram.sendMessage(message.chat.id, accessDenied(message.chat.id))
    }
    return
  }

  const reply = (text: string) =>
    ctx.telegram.sendMessage(message.chat.id, text, message.message_id)
  await ctx.telegram
    .call('sendChatAction', { chat_id: message.chat.id, action: 'typing' })
    .catch(() => {})

  try {
    const command = parseMessage(message.text)
    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
      const { library, version } = await ctx.store.read()
      const result = await execute(command, library, ctx.deps)
      if (!result.change) {
        await reply(result.reply)
        return
      }
      const status = await ctx.store.write(result.library, `movies: ${result.change}`, version)
      if (status === 'ok') {
        await reply(`${result.reply}\n\n${SAVED_NOTE}`)
        return
      }
      ctx.log?.(`Conflict on attempt ${attempt}, retrying`)
    }
    await reply(
      '❌ Не вдалося зберегти: хтось змінював список у ту саму секунду. Надішли повідомлення ще раз.',
    )
  } catch (error) {
    ctx.log?.(String(error))
    await reply(`❌ Щось пішло не так: ${(error as Error).message}\nСпробуй ще раз за хвилину.`)
  }
}
