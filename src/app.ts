import { OpenAPIHono } from '@hono/zod-openapi'
import { authMiddleware } from './common/auth/auth.middleware.ts'
import { configureApp } from './common/http/configure-app.ts'
import { mountDocs } from './common/http/docs.ts'
import { validationHook } from './common/http/validation.ts'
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

export function createApp(deps: AppDeps = {}): OpenAPIHono<AppEnv> {
  const app = new OpenAPIHono<AppEnv>({ defaultHook: validationHook })
  app.openAPIRegistry.registerComponent('securitySchemes', 'Bearer', { type: 'http', scheme: 'bearer' })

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

  mountDocs(app)

  return configureApp(app)
}
