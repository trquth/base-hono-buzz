import { ErrorCode, err } from '../common/http/error-code.ts'
import { httpRequest } from '../common/http/http-client.ts'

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
  html?: boolean
}

/** Shortens `text` to at most `max` UTF-16 units, ending with "…". Never splits a surrogate pair. */
export function truncate(text: string, max: number = MAX_MESSAGE_LENGTH): string {
  if (text.length <= max) return text
  let end = max - 1
  const last = text.charCodeAt(end - 1)
  if (last >= 0xd800 && last <= 0xdbff) end -= 1
  return text.slice(0, end) + '…'
}

type TelegramResponse = {
  ok?: boolean
  error_code?: number
  parameters?: { retry_after?: number }
}

function telegramError(extra?: Record<string, unknown>) {
  return err(502, ErrorCode.TELEGRAM_ERROR, ERROR_MESSAGE, extra)
}

/**
 * Sends a message to the configured chat with parse mode HTML and link previews off.
 * By default `text` is plain: it is truncated to 4096 characters and HTML-escaped. With `{ html: true }` it is
 * trusted Telegram HTML built by the caller (escape every value with `escapeHtml`) and is sent as is.
 * Any failure is thrown as a 502 TELEGRAM_ERROR whose message and fields never contain the bot token.
 */
export async function sendMessage(
  { botToken, chatId }: TelegramCredentials,
  text: string,
  options: TelegramSendOptions = {}
): Promise<void> {
  let body: TelegramResponse
  try {
    const res = await httpRequest<TelegramResponse>(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      method: 'POST',
      json: {
        chat_id: chatId,
        text: options.html ? text : escapeHtml(truncate(text)),
        parse_mode: 'HTML',
        disable_web_page_preview: true
      },
      timeoutMs: REQUEST_TIMEOUT_MS
    })
    body = res.data
  } catch {
    // HttpClientError keeps no URL (and so no token); any failure is the same 502.
    throw telegramError()
  }

  if (body?.ok === true) return

  const retryAfter = body?.error_code === 429 ? body.parameters?.retry_after : undefined
  throw telegramError(typeof retryAfter === 'number' ? { retryAfterSeconds: retryAfter } : undefined)
}
