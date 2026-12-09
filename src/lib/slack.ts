import { ErrorCode, err } from '../common/http/error-code.ts'
import { httpRequest } from '../common/http/http-client.ts'
import { truncate } from '../common/notify/text.ts'

const REQUEST_TIMEOUT_MS = 10_000
const ERROR_MESSAGE = 'Could not send the Slack message.'
/** Slack rejects very long messages; stay well inside its limit. */
export const SLACK_MAX_LENGTH = 3000

/** Slack mrkdwn: only `&`, `<` and `>` are control characters (they start links and mentions such as `<!channel>`). */
export function escapeSlack(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

/** True only for an https incoming-webhook URL on Slack's own host; anything else is treated as not configured. */
export function isSlackWebhookUrl(value: string | undefined): value is string {
  if (!value) return false
  try {
    const url = new URL(value)
    return url.protocol === 'https:' && url.hostname === 'hooks.slack.com' && url.pathname.startsWith('/services/')
  } catch {
    return false
  }
}

export type SlackSendOptions = {
  /** `text` is already Slack mrkdwn built by the caller (values escaped): sent as is. */
  markup?: boolean
}

/**
 * Posts a message to the incoming webhook. Plain text is escaped and shortened; with `{ markup: true }` the text is
 * trusted mrkdwn from the service. Any failure is a 502 SLACK_ERROR whose message never contains the webhook URL.
 */
export async function sendSlackMessage(webhookUrl: string, text: string, options: SlackSendOptions = {}): Promise<void> {
  let ok: boolean
  try {
    const res = await httpRequest(webhookUrl, {
      method: 'POST',
      json: { text: options.markup ? text : escapeSlack(truncate(text, SLACK_MAX_LENGTH)) },
      timeoutMs: REQUEST_TIMEOUT_MS,
      lenient: true
    })
    ok = res.ok
  } catch {
    throw err(502, ErrorCode.SLACK_ERROR, ERROR_MESSAGE)
  }
  if (ok) return

  throw err(502, ErrorCode.SLACK_ERROR, ERROR_MESSAGE)
}
