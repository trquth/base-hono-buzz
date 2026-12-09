import type { Env as HonoEnv, Hono } from 'hono'
import { errorHandler, notFoundHandler } from './error-handler.ts'

/**
 * Everything every app built here shares: the 404 and error handlers.
 * `createApp` calls it, so tests boot the same behavior. (No CORS or docs: this Worker is called server to server.)
 */
export function configureApp<E extends HonoEnv>(app: Hono<E>): Hono<E> {
  app.notFound(notFoundHandler)
  app.onError(errorHandler)
  return app
}
