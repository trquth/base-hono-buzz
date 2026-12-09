import { isDiscordWebhookUrl } from '../../lib/discord.ts'
import { isSlackWebhookUrl } from '../../lib/slack.ts'
import { DiscordNotificationRepository } from '../../repositories/discord-notification.repository.ts'
import type { NotificationRepository } from '../../repositories/notification.repository.ts'
import { SlackNotificationRepository } from '../../repositories/slack-notification.repository.ts'
import { TelegramNotificationRepository } from '../../repositories/telegram-notification.repository.ts'

type PlatformEnv = Partial<Pick<Env, 'TELEGRAM_BOT_TOKEN' | 'TELEGRAM_CHAT_ID' | 'SLACK_WEBHOOK_URL' | 'DISCORD_WEBHOOK_URL'>>

/**
 * One repository per configured platform. A platform is configured when its secrets are set (and, for the webhooks,
 * are https URLs on the platform's own host); anything else leaves it out, so it can never be targeted.
 */
export function createNotifiers(env: PlatformEnv): NotificationRepository[] {
  const notifiers: NotificationRepository[] = []
  if (env.TELEGRAM_BOT_TOKEN && env.TELEGRAM_CHAT_ID) {
    notifiers.push(new TelegramNotificationRepository({ botToken: env.TELEGRAM_BOT_TOKEN, chatId: env.TELEGRAM_CHAT_ID }))
  }
  if (isSlackWebhookUrl(env.SLACK_WEBHOOK_URL)) notifiers.push(new SlackNotificationRepository(env.SLACK_WEBHOOK_URL))
  if (isDiscordWebhookUrl(env.DISCORD_WEBHOOK_URL)) notifiers.push(new DiscordNotificationRepository(env.DISCORD_WEBHOOK_URL))
  return notifiers
}
