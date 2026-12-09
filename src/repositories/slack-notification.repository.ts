import { sendSlackMessage } from '../lib/slack.ts'
import { NotificationRepository, type SendOptions } from './notification.repository.ts'

export class SlackNotificationRepository extends NotificationRepository {
  readonly platform = 'slack' as const

  constructor(private readonly webhookUrl: string) {
    super()
  }

  send(text: string, options?: SendOptions): Promise<void> {
    return sendSlackMessage(this.webhookUrl, text, options)
  }
}
