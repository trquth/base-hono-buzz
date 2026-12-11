import { sendTelegramMessage, type TelegramCredentials, type TelegramMessage } from '../lib/telegram.ts'
import { MessageRepository } from './message.repository.ts'

export class TelegramMessageRepository extends MessageRepository {
  constructor(private readonly credentials: TelegramCredentials) {
    super()
  }

  send(message: TelegramMessage): Promise<{ messageId: number }> {
    return sendTelegramMessage(this.credentials, message)
  }
}
