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
      ...(replyTo && {
        reply_parameters: { message_id: replyTo, allow_sending_without_reply: true },
      }),
    })
  }
}
