/** Where notifications go. Services depend on this abstract class only; it is both the type and the injection token. */
export abstract class NotificationRepository {
  /** Sends plain text. Throws an `AppError` (e.g. 502 TELEGRAM_ERROR) when it cannot be delivered. */
  abstract send(text: string): Promise<void>
}
