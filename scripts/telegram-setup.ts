/**
 * Bot setup, safe to re-run: description, command menu, keyboard and webhook.
 *
 *   npm run telegram:setup
 *
 * Env (.env.local): TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID[, TELEGRAM_CHAT_ID_2…],
 *   TELEGRAM_WEBHOOK_URL (the Worker URL), TELEGRAM_WEBHOOK_SECRET
 */
import { collectChatIds } from './lib/chat-ids.ts'
import { HELP } from './lib/execute.ts'
import {
  BOT_COMMANDS,
  BOT_DESCRIPTION,
  BOT_NAME,
  BOT_SHORT_DESCRIPTION,
  TelegramApi,
} from './lib/telegram.ts'

const {
  TELEGRAM_BOT_TOKEN: token,
  TELEGRAM_WEBHOOK_URL: webhookUrl,
  TELEGRAM_WEBHOOK_SECRET: webhookSecret,
} = process.env
if (!token) {
  console.error('Set TELEGRAM_BOT_TOKEN (in .env.local or the environment)')
  process.exit(1)
}

const telegram = new TelegramApi(token)
const me = await telegram.call<{ username: string }>('getMe')
await telegram.call('setMyCommands', { commands: BOT_COMMANDS })
await telegram.call('setMyName', { name: BOT_NAME })
await telegram.call('setMyDescription', { description: BOT_DESCRIPTION })
await telegram.call('setMyShortDescription', { short_description: BOT_SHORT_DESCRIPTION })
console.log(`✓ Bot @${me.username}: description and commands set`)

if (webhookUrl) {
  if (!webhookSecret) {
    console.error('TELEGRAM_WEBHOOK_SECRET is required with TELEGRAM_WEBHOOK_URL')
    process.exit(1)
  }
  await telegram.call('setWebhook', {
    url: webhookUrl,
    secret_token: webhookSecret,
    allowed_updates: ['message'],
  })
  const info = await telegram.call<{ url: string; pending_update_count: number }>('getWebhookInfo')
  console.log(`✓ Webhook → ${info.url} (pending: ${info.pending_update_count})`)
}

const chatIds = collectChatIds(process.env)
if (chatIds.length) {
  // Sends the help with the keyboard so the buttons show up right away.
  for (const id of chatIds) {
    try {
      await telegram.sendMessage(id, HELP)
      console.log(`✓ Sent help with keyboard to chat ${id}`)
    } catch {
      // Bots can't message people who never pressed Start.
      console.log(
        `• Chat ${id}: не вдалося написати — людина ще не натиснула Start у боті (доступ уже є)`,
      )
    }
  }
} else {
  console.log(`\nНапиши боту (https://t.me/${me.username}) і візьми chat id з:`)
  console.log(`  curl https://api.telegram.org/bot<TOKEN>/getUpdates  (працює лише без webhook)`)
}
