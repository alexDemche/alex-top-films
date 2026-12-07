/**
 * Pulls new messages from the Telegram bot, applies them to movies.json
 * and replies. Run by .github/workflows/telegram.yml on a schedule.
 *
 * Env: TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID, TMDB_API_KEY, [OMDB_API_KEY]
 * Writes `changed=true|false` to $GITHUB_OUTPUT and the commit message to $COMMIT_MSG_FILE.
 */
import { appendFile, writeFile } from 'node:fs/promises'
import { createDeps } from './lib/deps.ts'
import { execute } from './lib/execute.ts'
import { readLibrary, writeLibrary } from './lib/movies-store.ts'
import { parseMessage } from './lib/parse-message.ts'
import { TelegramApi } from './lib/telegram.ts'

const { TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID, GITHUB_OUTPUT, COMMIT_MSG_FILE } = process.env
if (!TELEGRAM_BOT_TOKEN || !TELEGRAM_CHAT_ID) {
  console.error('TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID are required')
  process.exit(1)
}

const telegram = new TelegramApi(TELEGRAM_BOT_TOKEN)
const deps = createDeps()
const updates = await telegram.getUpdates()
console.log(`Received ${updates.length} update(s)`)

let library = await readLibrary()
const changes: string[] = []
const replies: Array<{ chatId: number; text: string; replyTo: number }> = []

for (const update of updates) {
  const message = update.message
  if (!message?.text) continue
  if (String(message.chat.id) !== TELEGRAM_CHAT_ID) {
    console.warn(`Ignoring message from unauthorized chat ${message.chat.id}`)
    continue
  }
  try {
    const result = await execute(parseMessage(message.text), library, deps)
    library = result.library
    if (result.change) changes.push(result.change)
    const suffix = result.change ? '\n\n⏳ На сайті зʼявиться за 1–2 хв.' : ''
    replies.push({
      chatId: message.chat.id,
      text: result.reply + suffix,
      replyTo: message.message_id,
    })
  } catch (error) {
    console.error(error)
    replies.push({
      chatId: message.chat.id,
      text: `❌ Помилка: ${(error as Error).message}`,
      replyTo: message.message_id,
    })
  }
}

if (changes.length) {
  await writeLibrary(library)
  const subject =
    changes.length === 1
      ? `movies: ${changes[0]}`
      : `movies: ${changes.length} updates via Telegram`
  const body = changes.length > 1 ? `\n\n${changes.map((c) => `- ${c}`).join('\n')}` : ''
  if (COMMIT_MSG_FILE) await writeFile(COMMIT_MSG_FILE, `${subject}${body}\n`)
}
if (GITHUB_OUTPUT) await appendFile(GITHUB_OUTPUT, `changed=${changes.length > 0}\n`)

// Acknowledge processed updates so they are not delivered again.
const lastUpdate = updates.at(-1)
if (lastUpdate) await telegram.getUpdates(lastUpdate.update_id + 1)

for (const reply of replies) {
  await telegram.sendMessage(reply.chatId, reply.text, reply.replyTo)
}
console.log(`Applied ${changes.length} change(s)`)
