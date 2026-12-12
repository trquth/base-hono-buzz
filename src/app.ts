import { OpenAPIHono } from '@hono/zod-openapi'
import { authMiddleware } from './common/auth/auth.middleware.ts'
import { configureApp } from './common/http/configure-app.ts'
import { mountDocs } from './common/http/docs.ts'
import { validationHook } from './common/http/validation.ts'
import { healthRoute } from './routes/health.route.ts'
import { faviconRoute } from './routes/favicon.route.ts'
import { PLATFORMS } from './common/notify/platform.ts'
import { createPlatformRoutes } from './routes/platform.route.ts'
import { customNotifyRoute } from './routes/custom-notify.route.ts'
import { meNotifyRoute } from './routes/me-notify.route.ts'
import { notifyRoute } from './routes/notify.route.ts'
import { NotificationRepository } from './repositories/notification.repository.ts'
import { createNotifiers } from './common/notify/notifiers.ts'
import type { TelegramCredentials } from './lib/telegram.ts'
import { MessageRepository } from './repositories/message.repository.ts'
import { TelegramMessageRepository } from './repositories/telegram-message.repository.ts'
import { telegramMessageRoute } from './routes/telegram-message.route.ts'

export type AppEnv = {
  Bindings: Env
  Variables: {
    notifiers: NotificationRepository[]
    /** Builds the messenger for the bot and chat a request names (POST /notify/telegram/messages). */
    messenger: Messenger
  }
}

export type Messenger = (credentials: TelegramCredentials) => MessageRepository

export type AppDeps = {
  /** Replaces the repositories built from the environment (tests pass in-memory fakes). */
  notifiers?: NotificationRepository[]
  /** Replaces the Telegram messenger built for each direct message. */
  messenger?: Messenger
}

const telegramMessenger: Messenger = (credentials) => new TelegramMessageRepository(credentials)

export function createApp(deps: AppDeps = {}): OpenAPIHono<AppEnv> {
  const app = new OpenAPIHono<AppEnv>({ defaultHook: validationHook })
  app.openAPIRegistry.registerComponent('securitySchemes', 'Bearer', { type: 'http', scheme: 'bearer' })

  app.use('*', async (c, next) => {
    c.set('notifiers', deps.notifiers ?? createNotifiers(c.env))
    c.set('messenger', deps.messenger ?? telegramMessenger)
    await next()
  })

  app.route('/', healthRoute)
  app.route('/', faviconRoute)

  // Protected routes are listed explicitly, so health stays public and unknown paths still answer 404.
  app.use('/notify/*', authMiddleware)
  app.route('/notify', notifyRoute)
  app.route('/notify/custom', customNotifyRoute)
  for (const platform of PLATFORMS) {
    app.route(`/notify/${platform}`, createPlatformRoutes(platform))
  }
  app.route('/notify/telegram', telegramMessageRoute)
  app.route('/notify/telegram/me', meNotifyRoute)

  mountDocs(app)

  return configureApp(app)
}
