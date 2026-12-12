import type { MessageRepository } from '../repositories/message.repository.ts'
import type { MeNotifyInput } from '../schemas/me-notify.schema.ts'
import { sendDirectMessage } from './telegram-message.service.ts'

/**
 * Sends the caller's content through `messages` (already bound to the caller's bot and the owner's chat), exactly as
 * a direct message: `HTML` and `MarkdownV2` are sent as given (only holders of NOTIFY_API_KEY reach this), `plain` is
 * shown as written. Delivery errors propagate unchanged.
 */
export function notifyMe(
  messages: MessageRepository,
  input: Pick<MeNotifyInput, 'text' | 'parseMode' | 'photoUrl' | 'buttons'>
): Promise<{ messageId: number }> {
  return sendDirectMessage(messages, input)
}
