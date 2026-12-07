/**
 * Bot setup, safe to re-run: removes any webhook (polling needs none), sets the
 * description, command menu and keyboard, and prints chat ids of people who wrote.
 *
 *   npm run telegram:setup
 */
import { HELP } from './lib/execute.ts'
import {
  BOT_COMMANDS,
  BOT_DESCRIPTION,
  BOT_SHORT_DESCRIPTION,
  TelegramApi,
} from './lib/telegram.ts'

const { TELEGRAM_BOT_TOKEN: token, TELEGRAM_CHAT_ID: chatId } = process.env
if (!token) {
  console.error('Set TELEGRAM_BOT_TOKEN (in .env.local or the environment)')
  process.exit(1)
}

const telegram = new TelegramApi(token)
const me = await telegram.call<{ username: string }>('getMe')
await telegram.call('deleteWebhook')
await telegram.call('setMyCommands', { commands: BOT_COMMANDS })
await telegram.call('setMyDescription', { description: BOT_DESCRIPTION })
await telegram.call('setMyShortDescription', { short_description: BOT_SHORT_DESCRIPTION })
console.log(`✓ Bot @${me.username}: webhook removed, description and commands set`)

if (chatId) {
  // Sends the help with the keyboard so the buttons show up right away.
  await telegram.sendMessage(chatId, HELP)
  console.log(`✓ Sent help with keyboard to chat ${chatId}`)
} else {
  // Peek without acknowledging, so the messages are still processed by the sync.
  const updates = await telegram.getUpdates()
  const chats = new Map(
    updates.flatMap((u) => (u.message ? [[u.message.chat.id, u.message.chat] as const] : [])),
  )
  if (chats.size === 0) {
    console.log(
      `\nНапиши боту (https://t.me/${me.username}) і запусти ще раз, щоб побачити chat id.`,
    )
  }
  for (const [id, chat] of chats) {
    console.log(`  chat id ${id}  ${chat.username ? `@${chat.username}` : (chat.first_name ?? '')}`)
  }
}
