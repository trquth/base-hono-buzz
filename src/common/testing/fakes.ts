import { NotificationRepository } from '../../repositories/notification.repository.ts'

/** In-memory notification channel for tests: records what was sent, and can be told to fail. */
export class InMemoryNotificationRepository extends NotificationRepository {
  readonly sent: string[] = []

  private readonly failWith: Error | undefined

  constructor(failWith?: Error) {
    super()
    this.failWith = failWith
  }

  async send(text: string): Promise<void> {
    if (this.failWith) throw this.failWith
    this.sent.push(text)
  }
}
