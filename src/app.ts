import { Hono } from 'hono'
import { authMiddleware } from './common/auth/auth.middleware.ts'
import { configureApp } from './common/http/configure-app.ts'
import { healthRoute } from './routes/health.route.ts'
import { notifyRoute } from './routes/notify.route.ts'
import { NotificationRepository } from './repositories/notification.repository.ts'
import { TelegramNotificationRepository } from './repositories/telegram-notification.repository.ts'

export type AppEnv = {
  Bindings: Env
  Variables: { notifications: NotificationRepository }
}

export type AppDeps = {
  /** Replaces the Telegram repository (tests pass an in-memory fake). */
  notifications?: NotificationRepository
}

export function createApp(deps: AppDeps = {}) {
  const app = new Hono<AppEnv>()

  app.use('*', async (c, next) => {
    c.set(
      'notifications',
      deps.notifications ??
        new TelegramNotificationRepository({
          botToken: c.env.TELEGRAM_BOT_TOKEN,
          chatId: c.env.TELEGRAM_CHAT_ID
        })
    )
    await next()
  })

  app.route('/', healthRoute)

  // Protected routes are listed explicitly, so health stays public and unknown paths still answer 404.
  app.use('/notify/*', authMiddleware)
  app.route('/notify', notifyRoute)

  return configureApp(app)
}
