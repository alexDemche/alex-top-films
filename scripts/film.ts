/**
 * CLI with the same syntax as the Telegram bot.
 *
 *   npm run film -- "Інтерстеллар 2014 9.5 — космос"
 *   npm run film -- /find nolan
 *   npm run film -- /rate 12 8.5 --dry-run
 */
import { createDeps } from './lib/deps.ts'
import { execute } from './lib/execute.ts'
import { readLibrary, writeLibrary } from './lib/movies-store.ts'
import { parseMessage } from './lib/parse-message.ts'

const args = process.argv.slice(2)
const dryRun = args.includes('--dry-run')
const text = args.filter((a) => a !== '--dry-run').join(' ')

const library = await readLibrary()
const result = await execute(parseMessage(text), library, createDeps(process.env))
console.log(result.reply)

if (result.change && !dryRun) {
  await writeLibrary(result.library)
  console.log(`\n💾 Saved: ${result.change}`)
} else if (result.change) {
  console.log('\n(dry run — nothing written)')
}
