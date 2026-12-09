export type SendOptions = {
  /** `text` is Telegram HTML built by the service (every value escaped); otherwise it is plain text. */
  html?: boolean
}

/** Where notifications go. Services depend on this abstract class only; it is both the type and the injection token. */
export abstract class NotificationRepository {
  /** Sends a message. Throws an `AppError` (e.g. 502 TELEGRAM_ERROR) when it cannot be delivered. */
  abstract send(text: string, options?: SendOptions): Promise<void>
}
