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
import { notifyRoute } from './routes/notify.route.ts'
import { NotificationRepository } from './repositories/notification.repository.ts'
import { createNotifiers } from './common/notify/notifiers.ts'

export type AppEnv = {
  Bindings: Env
  Variables: { notifiers: NotificationRepository[] }
}

export type AppDeps = {
  /** Replaces the repositories built from the environment (tests pass in-memory fakes). */
  notifiers?: NotificationRepository[]
}

export function createApp(deps: AppDeps = {}): OpenAPIHono<AppEnv> {
  const app = new OpenAPIHono<AppEnv>({ defaultHook: validationHook })
  app.openAPIRegistry.registerComponent('securitySchemes', 'Bearer', { type: 'http', scheme: 'bearer' })

  app.use('*', async (c, next) => {
    c.set('notifiers', deps.notifiers ?? createNotifiers(c.env))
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

  mountDocs(app)

  return configureApp(app)
}
