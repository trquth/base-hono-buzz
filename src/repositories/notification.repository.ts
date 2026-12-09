import type { Platform } from '../common/notify/platform.ts'

export type SendOptions = {
  /**
   * `text` is already in the platform's own markup, built by the service (every value escaped): sent as is and never
   * shortened. Otherwise `text` is plain and the platform escapes it.
   */
  markup?: boolean
}

/** Where notifications go. Services depend on this abstract class only; it is both the type and the injection token. */
export abstract class NotificationRepository {
  abstract readonly platform: Platform

  /** Sends a message. Throws an `AppError` (e.g. 502 TELEGRAM_ERROR) when it cannot be delivered. */
  abstract send(text: string, options?: SendOptions): Promise<void>
}
