import type { TelegramMessage } from '../lib/telegram.ts'

/**
 * Where a direct message goes: one bot and one chat, chosen by the caller. Services depend on this abstract class
 * only; it is both the type and the injection token.
 */
export abstract class MessageRepository {
  /** Sends one message and returns its id. Throws an `AppError` (502 TELEGRAM_ERROR) when it cannot be delivered. */
  abstract send(message: TelegramMessage): Promise<{ messageId: number }>
}
