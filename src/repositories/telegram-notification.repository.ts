import { sendMessage, type TelegramCredentials } from '../lib/telegram.ts'
import { NotificationRepository, type SendOptions } from './notification.repository.ts'

export class TelegramNotificationRepository extends NotificationRepository {
  constructor(private readonly credentials: TelegramCredentials) {
    super()
  }

  send(text: string, options?: SendOptions): Promise<void> {
    return sendMessage(this.credentials, text, options)
  }
}
