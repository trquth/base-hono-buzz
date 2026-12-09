import { OpenAPIHono, createRoute, z } from '@hono/zod-openapi'
import type { AppEnv } from '../app.ts'
import { ok } from '../common/http/envelope.ts'
import { okResponse, telegramResponse, unauthorizedResponse, validationResponse } from '../common/http/openapi.ts'
import { validationHook } from '../common/http/validation.ts'
import { notifySchema } from '../schemas/notify.schema.ts'
import { notifyBuild } from '../services/notify.service.ts'

const route = createRoute({
  method: 'post',
  path: '/',
  tags: ['Notify'],
  summary: 'Report a finished build',
  description: 'Sends a summary of the build to the configured Telegram chat. The chat cannot be chosen by the caller.',
  security: [{ Bearer: [] }],
  request: { body: { required: true, content: { 'application/json': { schema: notifySchema } } } },
  responses: {
    200: okResponse(z.object({ sent: z.literal(true) }), 'The message was sent.'),
    401: unauthorizedResponse,
    422: validationResponse,
    502: telegramResponse
  }
})

export const notifyRoute = new OpenAPIHono<AppEnv>({ defaultHook: validationHook }).openapi(route, async (c) => {
  await notifyBuild(c.var.notifications, c.req.valid('json'))
  return ok(c, { sent: true as const }, 200)
})
