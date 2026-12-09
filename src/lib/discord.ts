import { ErrorCode, err } from '../common/http/error-code.ts'
import { httpRequest } from '../common/http/http-client.ts'
import { truncate } from '../common/notify/text.ts'

const REQUEST_TIMEOUT_MS = 10_000
const ERROR_MESSAGE = 'Could not send the Discord message.'
/** Discord rejects `content` longer than 2000 characters. */
export const DISCORD_MAX_LENGTH = 2000

/** Backslash-escapes the Markdown Discord renders, so caller text is shown as written. */
export function escapeDiscord(text: string): string {
  return text.replace(/[\\*_~`|>#[\]()]/g, '\\$&')
}

/** True only for an https webhook URL on Discord's own host; anything else is treated as not configured. */
export function isDiscordWebhookUrl(value: string | undefined): value is string {
  if (!value) return false
  try {
    const url = new URL(value)
    return (
      url.protocol === 'https:' &&
      ['discord.com', 'discordapp.com'].includes(url.hostname) &&
      url.pathname.startsWith('/api/webhooks/')
    )
  } catch {
    return false
  }
}

export type DiscordSendOptions = {
  /** `text` is already Discord Markdown built by the caller (values escaped, within 2000 characters): sent as is. */
  markup?: boolean
}

type DiscordResponse = { retry_after?: number } | undefined

/**
 * Posts a message to the webhook. Mentions are always disabled, so `@everyone` in a value can never ping anyone.
 * Plain text is escaped and shortened; with `{ markup: true }` the text is trusted Markdown from the service.
 * Any failure is a 502 DISCORD_ERROR whose message never contains the webhook URL.
 */
export async function sendDiscordMessage(
  webhookUrl: string,
  text: string,
  options: DiscordSendOptions = {}
): Promise<void> {
  let res: { ok: boolean; status: number; data: DiscordResponse }
  try {
    res = await httpRequest<DiscordResponse>(webhookUrl, {
      method: 'POST',
      json: {
        content: options.markup ? text : truncate(escapeDiscord(text), DISCORD_MAX_LENGTH),
        allowed_mentions: { parse: [] }
      },
      timeoutMs: REQUEST_TIMEOUT_MS,
      lenient: true
    })
  } catch {
    throw err(502, ErrorCode.DISCORD_ERROR, ERROR_MESSAGE)
  }
  if (res.ok) return

  const retryAfter = res.status === 429 ? res.data?.retry_after : undefined
  throw err(
    502,
    ErrorCode.DISCORD_ERROR,
    ERROR_MESSAGE,
    typeof retryAfter === 'number' ? { retryAfterSeconds: Math.ceil(retryAfter) } : undefined
  )
}
