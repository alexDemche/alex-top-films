import { BUTTONS } from './parse-message.ts'

export interface TelegramMessage {
  message_id: number
  chat: { id: number; type: string; username?: string; first_name?: string }
  from?: { id: number; username?: string }
  text?: string
}

export interface TelegramUpdate {
  update_id: number
  message?: TelegramMessage
}

/** Persistent buttons under the input field; each sends its label as a message. */
export const KEYBOARD = {
  keyboard: [
    [{ text: BUTTONS.later }, { text: BUTTONS.last }],
    [{ text: BUTTONS.help }, { text: BUTTONS.site }],
  ],
  resize_keyboard: true,
  is_persistent: true,
  input_field_placeholder: 'Назва + оцінка, або «потім Назва»',
}

export const BOT_COMMANDS = [
  { command: 'help', description: 'Як додавати фільми' },
  { command: 'later', description: 'Список «подивитись потім»' },
  { command: 'seen', description: 'Подивився з «потім»: /seen 3 9' },
  { command: 'unlater', description: 'Прибрати з «потім»: /unlater 3' },
  { command: 'last', description: 'Останні переглянуті' },
  { command: 'find', description: 'Знайти: /find nolan' },
  { command: 'rate', description: 'Змінити оцінку: /rate 12 8.5' },
  { command: 'note', description: 'Змінити нотатку: /note 12 текст' },
  { command: 'remove', description: 'Видалити: /remove 12' },
  { command: 'site', description: 'Посилання на сайт' },
]

/** Shown in the empty chat before pressing Start (up to 512 chars). */
export const BOT_NAME = 'Alex and Julya top films'

export const BOT_DESCRIPTION = `Наш щоденник фільмів, серіалів і мультиків — Alex and Julya top films.

🎬 Подивився — напиши назву й оцінку:
«Інтерстеллар 9.5 — космос»
«мультик Шрек 9»

👀 Хочеш подивитись потім:
«потім Дюна»

Постер, рік, режисер і жанри підтягнуться самі.
⚡ Відповідаю одразу, сайт оновлюється за 1–2 хв.`

/** Shown on the bot's profile page (up to 120 chars). */
export const BOT_SHORT_DESCRIPTION =
  'Щоденник фільмів: «Назва 9.5» — переглянуте, «потім Назва» — на потім.'

export class TelegramApi {
  private readonly token: string

  constructor(token: string) {
    this.token = token
  }

  async call<T>(method: string, body: Record<string, unknown> = {}): Promise<T> {
    const response = await fetch(`https://api.telegram.org/bot${this.token}/${method}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
    const data = (await response.json()) as { ok: boolean; result: T; description?: string }
    if (!data.ok) throw new Error(`Telegram ${method}: ${data.description ?? response.status}`)
    return data.result
  }

  getUpdates(offset?: number) {
    return this.call<TelegramUpdate[]>('getUpdates', {
      offset,
      timeout: 0,
      allowed_updates: ['message'],
    })
  }

  sendMessage(chatId: number | string, text: string, replyTo?: number) {
    return this.call('sendMessage', {
      chat_id: chatId,
      text,
      link_preview_options: { is_disabled: true },
      reply_markup: KEYBOARD,
      ...(replyTo && {
        reply_parameters: { message_id: replyTo, allow_sending_without_reply: true },
      }),
    })
  }
}
