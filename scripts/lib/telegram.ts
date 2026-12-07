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
  input_field_placeholder: 'Напр.: Дюна 9  або  потім Дюна',
}

export const BOT_COMMANDS = [
  { command: 'help', description: 'Як додавати фільми — з прикладами' },
  { command: 'later', description: 'Показати список «подивитись потім»' },
  { command: 'last', description: 'Показати останні переглянуті' },
  { command: 'find', description: 'Знайти фільм і його номер: /find назва' },
  { command: 'rate', description: 'Змінити оцінку: /rate номер оцінка' },
  { command: 'note', description: 'Змінити нотатку: /note номер текст' },
  { command: 'remove', description: 'Видалити фільм: /remove номер' },
  { command: 'seen', description: 'Подивились фільм з «потім»: /seen номер оцінка' },
  { command: 'unlater', description: 'Прибрати з «потім»: /unlater номер' },
  { command: 'site', description: 'Посилання на сайт' },
]

/** Shown in the empty chat before pressing Start (up to 512 chars). */
export const BOT_NAME = 'Alex and Julya top films'

export const BOT_DESCRIPTION = `Наш щоденник фільмів, серіалів і мультиків — Alex and Julya top films.

🎬 Подивились? Напиши назву й оцінку від 0 до 10:
«Інтерстеллар 9.5»
«мультик Шрек 9 — дуже смішно»

👀 Хочете подивитись пізніше? Почни зі слова «потім»:
«потім Дюна»

Постер, рік, режисер і жанри я знайду сам.
⚡ Відповідаю одразу, сайт оновлюється за 1–2 хв.`

/** Shown on the bot's profile page (up to 120 chars). */
export const BOT_SHORT_DESCRIPTION =
  'Наш щоденник фільмів. Напиши «Дюна 9» — додам у переглянуті, «потім Дюна» — збережу на потім.'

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
