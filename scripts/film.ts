/**
 * CLI with the same syntax as the Telegram bot.
 *
 *   npm run film -- "Інтерстеллар 2014 9.5 — космос"
 *   npm run film -- /find nolan
 *   npm run film -- /rate 12 8.5 --dry-run
 */
import { createDeps } from './lib/deps.ts'
import { execute } from './lib/execute.ts'
import { readMovies, writeMovies } from './lib/movies-store.ts'
import { parseMessage } from './lib/parse-message.ts'

const args = process.argv.slice(2)
const dryRun = args.includes('--dry-run')
const text = args.filter((a) => a !== '--dry-run').join(' ')

const movies = await readMovies()
const result = await execute(parseMessage(text), movies, createDeps())
console.log(result.reply)

if (result.change && !dryRun) {
  await writeMovies(result.movies)
  console.log(`\n💾 movies.json updated: ${result.change}`)
} else if (result.change) {
  console.log('\n(dry run — nothing written)')
}
