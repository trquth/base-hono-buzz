import { sendMessage, type TelegramCredentials } from '../lib/telegram.ts'
import { NotificationRepository } from './notification.repository.ts'

export class TelegramNotificationRepository extends NotificationRepository {
  constructor(private readonly credentials: TelegramCredentials) {
    super()
  }

  send(text: string): Promise<void> {
    return sendMessage(this.credentials, text)
  }
}
