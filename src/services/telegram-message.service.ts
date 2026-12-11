import type { TelegramButton } from '../lib/telegram.ts'
import type { MessageRepository } from '../repositories/message.repository.ts'
import type { TelegramMessageInput } from '../schemas/telegram-message.schema.ts'

type ButtonInput = NonNullable<TelegramMessageInput['buttons']>[number][number]

/** The schema guarantees exactly one of `url` or `callbackData`. */
function toButton(b: ButtonInput): TelegramButton {
  return b.url !== undefined ? { text: b.text, url: b.url } : { text: b.text, callbackData: b.callbackData ?? '' }
}

/**
 * Sends the caller's content through `messages` (already bound to the caller's bot and chat). `HTML` and `MarkdownV2`
 * are sent as given, so the caller owns its markup and escaping (only holders of NOTIFY_API_KEY reach this); `plain`
 * is shown as written. Delivery errors propagate unchanged.
 */
export function sendDirectMessage(
  messages: MessageRepository,
  input: Pick<TelegramMessageInput, 'text' | 'parseMode' | 'photoUrl' | 'buttons'>
): Promise<{ messageId: number }> {
  return messages.send({
    text: input.text,
    parseMode: input.parseMode,
    ...(input.photoUrl !== undefined ? { photoUrl: input.photoUrl } : {}),
    ...(input.buttons !== undefined ? { buttons: input.buttons.map((row) => row.map(toButton)) } : {})
  })
}
