/**
 * Buzz client: send Telegram messages with your own bot to any chat through buzz (POST /notify/telegram/messages).
 *
 * Copy this one file into your project (Cloudflare Workers, Node 18+, Deno, Bun, browsers): it depends on nothing but
 * `fetch`. Source of truth: base-hono-buzz/clients/buzz-client.ts; copy it again when it changes.
 *
 *   const buzz = createBuzzClient({ baseUrl: env.BUZZ_URL, apiKey: env.BUZZ_API_KEY, botToken: env.TELEGRAM_BOT_TOKEN })
 *   const { messageId } = await buzz.sendTelegramMessage({
 *     chatId: env.TELEGRAM_CHAT_ID,
 *     text: '<b>Hello</b>',
 *     buttons: [[{ text: 'Details', callbackData: 'details' }]]
 *   })
 *
 * Failures throw `BuzzError` with the HTTP `status`, buzz's stable `code` (e.g. `TELEGRAM_ERROR`, `UNAUTHORIZED`,
 * `VALIDATION_ERROR`; `NETWORK_ERROR` when no JSON answer came back) and `retryAfterSeconds` when Telegram is rate
 * limiting. Error messages never contain the API key or the bot token.
 */

export type BuzzParseMode = 'HTML' | 'MarkdownV2' | 'plain'

/** An inline keyboard button: exactly one of `callbackData` (1 to 64 bytes) or an https `url`. */
export type BuzzButton = { text: string; callbackData: string; url?: never } | { text: string; url: string; callbackData?: never }

export type BuzzTelegramMessage = {
  /** A numeric chat id (negative for groups) or a public `@channel_name`. */
  chatId: string | number
  /** Overrides the client's `botToken` for this message. */
  botToken?: string
  /** 1 to 4096 characters; with `photoUrl`, the caption (at most 1024). */
  text: string
  /** `HTML` (default) and `MarkdownV2` are sent as given: escape your own values. `plain` is shown as written. */
  parseMode?: BuzzParseMode
  /** An https image URL: the message becomes a photo with `text` as its caption. */
  photoUrl?: string
  /** 1 to 10 rows of 1 to 8 buttons. */
  buttons?: BuzzButton[][]
}

export type BuzzClientOptions = {
  /** The buzz Worker's base URL, e.g. https://buzz.example.workers.dev (no trailing path). */
  baseUrl: string
  /** Buzz's NOTIFY_API_KEY. */
  apiKey: string
  /** Your bot's token (from @BotFather): the bot that sends, so presses on its buttons reach your webhook. */
  botToken?: string
  /** Default 15 000. */
  timeoutMs?: number
  /** Replaces the global `fetch` (tests, custom runtimes). */
  fetch?: (input: string, init: RequestInit) => Promise<Response>
}

export class BuzzError extends Error {
  readonly status: number
  readonly code: string
  readonly retryAfterSeconds: number | undefined

  constructor(status: number, code: string, message: string, retryAfterSeconds?: number) {
    super(message)
    this.name = 'BuzzError'
    this.status = status
    this.code = code
    this.retryAfterSeconds = retryAfterSeconds
  }
}

type Envelope<T> =
  | { success: true; data: T }
  | { success: false; error: { code?: unknown; message?: unknown; retryAfterSeconds?: unknown } }

export type BuzzClient = {
  /** Sends one message with your bot. Resolves to Telegram's message id; throws `BuzzError` otherwise. */
  sendTelegramMessage(message: BuzzTelegramMessage): Promise<{ messageId: number }>
}

export function createBuzzClient(options: BuzzClientOptions): BuzzClient {
  const { apiKey, timeoutMs = 15_000 } = options
  const doFetch = options.fetch ?? ((input: string, init: RequestInit) => fetch(input, init))
  const url = `${options.baseUrl.replace(/\/+$/, '')}/notify/telegram/messages`

  return {
    async sendTelegramMessage(message) {
      const botToken = message.botToken ?? options.botToken ?? ''
      let res: Response
      let body: Envelope<{ messageId: number }>
      try {
        res = await doFetch(url, {
          method: 'POST',
          headers: { 'content-type': 'application/json', authorization: `Bearer ${apiKey}` },
          body: JSON.stringify({ ...message, botToken }),
          signal: AbortSignal.timeout(timeoutMs)
        })
        body = (await res.json()) as Envelope<{ messageId: number }>
      } catch {
        // Never keep the cause: it could carry the request, and so the key and the bot token.
        throw new BuzzError(0, 'NETWORK_ERROR', 'Could not reach buzz or read its answer.')
      }

      if (res.ok && body?.success === true && typeof body.data?.messageId === 'number') {
        return { messageId: body.data.messageId }
      }
      const error = body && body.success === false ? body.error : undefined
      const code = typeof error?.code === 'string' ? error.code : 'NETWORK_ERROR'
      const text = typeof error?.message === 'string' ? error.message : `Unexpected answer from buzz (HTTP ${res.status}).`
      const retry = typeof error?.retryAfterSeconds === 'number' ? error.retryAfterSeconds : undefined
      throw new BuzzError(res.status, code, redact(text, [apiKey, botToken]), retry)
    }
  }
}

/** Replaces every secret in `text` with `***`, so an error message can never carry them. */
function redact(text: string, secrets: string[]): string {
  return secrets.filter((s) => s.length > 0).reduce((t, s) => t.split(s).join('***'), text)
}
