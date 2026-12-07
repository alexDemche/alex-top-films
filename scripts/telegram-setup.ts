/**
 * One-time bot setup: removes any webhook (polling needs none), registers
 * the command menu and prints chat ids of people who wrote to the bot.
 *
 *   TELEGRAM_BOT_TOKEN=... npm run telegram:setup
 */
import { TelegramApi } from './lib/telegram.ts'

const token = process.env.TELEGRAM_BOT_TOKEN
if (!token) {
  console.error('Set TELEGRAM_BOT_TOKEN (in .env.local or the environment)')
  process.exit(1)
}

const telegram = new TelegramApi(token)
const me = await telegram.call<{ username: string }>('getMe')
await telegram.call('deleteWebhook')
await telegram.call('setMyCommands', {
  commands: [
    { command: 'help', description: 'Як додати фільм' },
    { command: 'find', description: 'Знайти у списку: /find nolan' },
    { command: 'last', description: 'Останні додані' },
    { command: 'rate', description: 'Змінити оцінку: /rate 12 8.5' },
    { command: 'note', description: 'Змінити нотатку: /note 12 текст' },
    { command: 'remove', description: 'Видалити: /remove 12' },
    { command: 'series', description: 'Додати серіал: /series Dark 9' },
  ],
})
console.log(`✓ Bot @${me.username}: webhook removed, commands registered`)

// Peek without acknowledging, so the messages are still processed by the sync.
const updates = await telegram.getUpdates()
const chats = new Map(
  updates.flatMap((u) => (u.message ? [[u.message.chat.id, u.message.chat] as const] : [])),
)
if (chats.size === 0) {
  console.log(
    `\nНапиши боту будь-що (https://t.me/${me.username}) і запусти цю команду ще раз, щоб побачити свій chat id.`,
  )
} else {
  console.log('\nChat ids (додай свій як секрет TELEGRAM_CHAT_ID):')
  for (const [id, chat] of chats)
    console.log(`  ${id}  ${chat.username ? `@${chat.username}` : (chat.first_name ?? '')}`)
}
