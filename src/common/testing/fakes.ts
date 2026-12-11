import type { Platform } from '../notify/platform.ts'
import { NotificationRepository, type SendOptions } from '../../repositories/notification.repository.ts'
import { MessageRepository } from '../../repositories/message.repository.ts'
import type { TelegramCredentials, TelegramMessage } from '../../lib/telegram.ts'

/** In-memory notification channel for tests: records what was sent, and can be told to fail. */
export class InMemoryNotificationRepository extends NotificationRepository {
  readonly sent: string[] = []
  /** The options of each message in `sent`, same order. */
  readonly sentWith: SendOptions[] = []

  private readonly failWith: Error | undefined
  readonly platform: Platform

  constructor(failWith?: Error, platform: Platform = 'telegram') {
    super()
    this.failWith = failWith
    this.platform = platform
  }

  async send(text: string, options: SendOptions = {}): Promise<void> {
    if (this.failWith) throw this.failWith
    this.sent.push(text)
    this.sentWith.push(options)
  }
}

/** In-memory direct messenger for tests: records each message with the bot and chat it was meant for. */
export class InMemoryMessageRepository extends MessageRepository {
  readonly sent: Array<{ credentials: TelegramCredentials; message: TelegramMessage }> = []
  private nextId = 1

  constructor(
    readonly credentials: TelegramCredentials,
    private readonly failWith?: Error
  ) {
    super()
  }

  async send(message: TelegramMessage): Promise<{ messageId: number }> {
    if (this.failWith) throw this.failWith
    this.sent.push({ credentials: this.credentials, message })
    return { messageId: this.nextId++ }
  }
}
