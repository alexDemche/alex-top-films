/**
 * Uploads Worker secrets from .env.local in one go (values never printed).
 *
 *   npm run worker:secrets
 */
import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { collectChatIds } from './lib/chat-ids.ts'

const REQUIRED = [
  'TELEGRAM_BOT_TOKEN',
  'TELEGRAM_WEBHOOK_SECRET',
  'TMDB_API_KEY',
  'GITHUB_TOKEN',
] as const
const OPTIONAL = ['OMDB_API_KEY'] as const

const chatIds = collectChatIds(process.env)
const missing: string[] = REQUIRED.filter((key) => !process.env[key])
if (!chatIds.length) missing.push('TELEGRAM_CHAT_ID')
if (missing.length) {
  console.error(`Missing in .env.local: ${missing.join(', ')}`)
  process.exit(1)
}

// The Worker gets all allowed chats as one comma-separated secret.
const secrets: Record<string, string> = { TELEGRAM_CHAT_ID: chatIds.join(',') }
for (const key of [...REQUIRED, ...OPTIONAL]) {
  const value = process.env[key]
  if (value) secrets[key] = value
}

const dir = mkdtempSync(join(tmpdir(), 'atf-secrets-'))
const file = join(dir, 'secrets.json')
try {
  writeFileSync(file, JSON.stringify(secrets), { mode: 0o600 })
  const result = spawnSync(
    'npx',
    ['wrangler', 'secret', 'bulk', file, '-c', 'worker/wrangler.toml'],
    {
      stdio: 'inherit',
    },
  )
  process.exitCode = result.status ?? 1
} finally {
  rmSync(dir, { recursive: true, force: true })
}
console.log(`Uploaded: ${Object.keys(secrets).join(', ')} (${chatIds.length} allowed chat(s))`)
