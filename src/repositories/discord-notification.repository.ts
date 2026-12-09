import { sendDiscordMessage } from '../lib/discord.ts'
import { NotificationRepository, type SendOptions } from './notification.repository.ts'

export class DiscordNotificationRepository extends NotificationRepository {
  readonly platform = 'discord' as const

  constructor(private readonly webhookUrl: string) {
    super()
  }

  send(text: string, options?: SendOptions): Promise<void> {
    return sendDiscordMessage(this.webhookUrl, text, options)
  }
}
