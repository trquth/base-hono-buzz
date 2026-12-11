import { ErrorCode, err } from '../common/http/error-code.ts'
import { httpRequest } from '../common/http/http-client.ts'
import { truncate as shorten } from '../common/notify/text.ts'

export type TelegramCredentials = {
  botToken: string
  chatId: string
}

/** Telegram rejects messages longer than 4096 characters (UTF-16 units, after entity parsing). */
export const MAX_MESSAGE_LENGTH = 4096
const REQUEST_TIMEOUT_MS = 10_000
const ERROR_MESSAGE = 'Could not send the Telegram message.'

export function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

/** For a value inside an HTML attribute such as `href="..."`. */
export function escapeHtmlAttribute(text: string): string {
  return escapeHtml(text).replace(/"/g, '&quot;')
}

export type TelegramSendOptions = {
  /** `text` is already Telegram HTML (every value escaped by the caller): sent as is, never truncated. */
  markup?: boolean
}

/** Shortens `text` to at most `max` UTF-16 units (default 4096), ending with "…". */
export function truncate(text: string, max: number = MAX_MESSAGE_LENGTH): string {
  return shorten(text, max)
}

type TelegramResponse = {
  ok?: boolean
  error_code?: number
  parameters?: { retry_after?: number }
  result?: { message_id?: number }
}

function telegramError(extra?: Record<string, unknown>) {
  return err(502, ErrorCode.TELEGRAM_ERROR, ERROR_MESSAGE, extra)
}

/**
 * One Bot API call. Answers Telegram's `result` when `ok`; any failure is a 502 TELEGRAM_ERROR with a fixed message
 * (plus `retryAfterSeconds` on a 429) that never contains the bot token, the chat id or the text.
 */
async function call(botToken: string, method: string, json: Record<string, unknown>): Promise<TelegramResponse['result']> {
  let body: TelegramResponse
  try {
    const res = await httpRequest<TelegramResponse>(`https://api.telegram.org/bot${botToken}/${method}`, {
      method: 'POST',
      json,
      timeoutMs: REQUEST_TIMEOUT_MS
    })
    body = res.data
  } catch {
    // HttpClientError keeps no URL (and so no token); any failure is the same 502.
    throw telegramError()
  }

  if (body?.ok === true) return body.result

  const retryAfter = body?.error_code === 429 ? body.parameters?.retry_after : undefined
  throw telegramError(typeof retryAfter === 'number' ? { retryAfterSeconds: retryAfter } : undefined)
}

/**
 * Sends a message to the configured chat with parse mode HTML and link previews off.
 * By default `text` is plain: it is truncated to 4096 characters and HTML-escaped. With `{ markup: true }` it is
 * trusted Telegram HTML built by the caller (escape every value with `escapeHtml`) and is sent as is.
 * Any failure is thrown as a 502 TELEGRAM_ERROR whose message and fields never contain the bot token.
 */
export async function sendMessage(
  { botToken, chatId }: TelegramCredentials,
  text: string,
  options: TelegramSendOptions = {}
): Promise<void> {
  await call(botToken, 'sendMessage', {
    chat_id: chatId,
    text: options.markup ? text : escapeHtml(truncate(text)),
    parse_mode: 'HTML',
    disable_web_page_preview: true
  })
}

/** Telegram's limit for a photo caption. */
export const MAX_CAPTION_LENGTH = 1024

export type TelegramParseMode = 'HTML' | 'MarkdownV2' | 'plain'

/** An inline keyboard button: exactly one of `callbackData` or `url`. */
export type TelegramButton = { text: string; callbackData: string } | { text: string; url: string }

export type TelegramMessage = {
  /** The message text, or the photo's caption when `photoUrl` is set. */
  text: string
  /** `HTML` and `MarkdownV2` are sent as given (the caller owns escaping); `plain` is shown exactly as written. */
  parseMode: TelegramParseMode
  photoUrl?: string
  /** Rows of inline keyboard buttons, in order. */
  buttons?: TelegramButton[][]
}

/**
 * Sends a text message (link previews off) or, with `photoUrl`, a photo with `text` as its caption, with an optional
 * inline keyboard. Returns Telegram's message id. Plain text is HTML-escaped and sent as HTML so it shows as written.
 * Failures are the same token-free 502 TELEGRAM_ERROR as `sendMessage`.
 */
export async function sendTelegramMessage(
  { botToken, chatId }: TelegramCredentials,
  message: TelegramMessage
): Promise<{ messageId: number }> {
  const text = message.parseMode === 'plain' ? escapeHtml(message.text) : message.text
  const parseMode = message.parseMode === 'plain' ? 'HTML' : message.parseMode
  const keyboard = message.buttons?.length
    ? {
        reply_markup: {
          inline_keyboard: message.buttons.map((row) =>
            row.map((b) => ('url' in b ? { text: b.text, url: b.url } : { text: b.text, callback_data: b.callbackData }))
          )
        }
      }
    : {}

  const result = message.photoUrl
    ? await call(botToken, 'sendPhoto', {
        chat_id: chatId,
        photo: message.photoUrl,
        caption: text,
        parse_mode: parseMode,
        ...keyboard
      })
    : await call(botToken, 'sendMessage', {
        chat_id: chatId,
        text,
        parse_mode: parseMode,
        disable_web_page_preview: true,
        ...keyboard
      })

  const messageId = result?.message_id
  if (typeof messageId !== 'number') throw telegramError()
  return { messageId }
}
