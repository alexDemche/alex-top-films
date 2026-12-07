/**
 * Uploads Worker secrets from .env.local in one go (values never printed).
 *
 *   npm run worker:secrets
 */
import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const REQUIRED = [
  'TELEGRAM_BOT_TOKEN',
  'TELEGRAM_CHAT_ID',
  'TELEGRAM_WEBHOOK_SECRET',
  'TMDB_API_KEY',
  'GITHUB_TOKEN',
] as const
const OPTIONAL = ['OMDB_API_KEY'] as const

const missing = REQUIRED.filter((key) => !process.env[key])
if (missing.length) {
  console.error(`Missing in .env.local: ${missing.join(', ')}`)
  process.exit(1)
}

const secrets: Record<string, string> = {}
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
console.log(`Uploaded: ${Object.keys(secrets).join(', ')}`)
