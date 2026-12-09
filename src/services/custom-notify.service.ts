import { ErrorCode, err } from '../common/http/error-code.ts'
import type { NotificationRepository } from '../repositories/notification.repository.ts'
import type { CustomNotifyInput } from '../schemas/custom-notify.schema.ts'

/** `html` is Telegram markup: Slack and Discord cannot show it, so it is rejected before anything is sent. */
export function assertFormatSupported(targets: NotificationRepository[], format: CustomNotifyInput['format']): void {
  if (format !== 'html') return
  const others = targets.filter((t) => t.platform !== 'telegram').map((t) => t.platform)
  if (others.length > 0) {
    const issue = `Format "html" is only supported on telegram, not ${others.join(' or ')}.`
    throw err(422, ErrorCode.VALIDATION_ERROR, issue, { details: [{ field: 'format', issue }] })
  }
}

/**
 * Sends the caller's own content to one platform. `plain` is shown exactly as written (the platform escapes it);
 * `html` is sent as given, so the caller owns the markup (only holders of the bearer key reach this).
 * Delivery errors propagate unchanged.
 */
export async function notifyCustom(notifications: NotificationRepository, input: CustomNotifyInput): Promise<void> {
  await notifications.send(input.text, { markup: input.format === 'html' })
}
