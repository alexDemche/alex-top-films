import { createDeps } from '../../scripts/lib/deps.ts'
import { TelegramApi, type TelegramUpdate } from '../../scripts/lib/telegram.ts'
import { GitHubStore } from './github-store.ts'
import { handleUpdate, parseChatIds } from './handle-update.ts'

export interface Env {
  TELEGRAM_BOT_TOKEN: string
  /** One or more chat ids, comma-separated. */
  TELEGRAM_CHAT_ID: string
  TELEGRAM_WEBHOOK_SECRET: string
  TMDB_API_KEY: string
  OMDB_API_KEY?: string
  GITHUB_TOKEN: string
  GITHUB_REPO: string
  GITHUB_BRANCH: string
}

export default {
  async fetch(request, env, ctx): Promise<Response> {
    if (request.method !== 'POST') return new Response('alex-top-films bot is running')

    // Telegram echoes the secret we passed to setWebhook; anything else is not Telegram.
    if (request.headers.get('X-Telegram-Bot-Api-Secret-Token') !== env.TELEGRAM_WEBHOOK_SECRET) {
      return new Response('Forbidden', { status: 403 })
    }

    const update = (await request.json()) as TelegramUpdate
    // Acknowledge immediately so Telegram doesn't retry; work continues in the background.
    ctx.waitUntil(
      handleUpdate(update, {
        allowedChatIds: parseChatIds(env.TELEGRAM_CHAT_ID),
        telegram: new TelegramApi(env.TELEGRAM_BOT_TOKEN),
        store: new GitHubStore({
          token: env.GITHUB_TOKEN,
          repo: env.GITHUB_REPO,
          branch: env.GITHUB_BRANCH,
        }),
        deps: createDeps(env),
        log: console.log,
      }),
    )
    return new Response('ok')
  },
} satisfies ExportedHandler<Env>
