import { OpenAPIHono, createRoute, z } from '@hono/zod-openapi'
import type { AppEnv } from '../app.ts'
import { ok } from '../common/http/envelope.ts'
import { deliveryResponse, okResponse, sentSchema, unauthorizedResponse, validationResponse } from '../common/http/openapi.ts'
import { validationHook } from '../common/http/validation.ts'
import { notifySchema } from '../schemas/notify.schema.ts'
import { notifyBuild } from '../services/notify.service.ts'
import { deliver, selectTargets } from '../services/notify-targets.ts'

const route = createRoute({
  method: 'post',
  path: '/',
  tags: ['Build notification (template)'],
  summary: 'Report a finished build',
  description:
    'Sends a summary of the build to the configured platforms (Telegram, Slack, Discord): every configured one, or those named in `platforms`. A platform that fails does not block the others. The destinations cannot be chosen by the caller.',
  security: [{ Bearer: [] }],
  request: { body: { required: true, content: { 'application/json': { schema: notifySchema } } } },
  responses: {
    200: okResponse(sentSchema, 'The message was sent to at least one platform; `results` says which.'),
    401: unauthorizedResponse,
    422: validationResponse,
    502: deliveryResponse
  }
})

export const notifyRoute = new OpenAPIHono<AppEnv>({ defaultHook: validationHook }).openapi(route, async (c) => {
  const body = c.req.valid('json')
  const targets = selectTargets(c.var.notifiers, body.platforms)
  const results = await deliver(targets, (target) => notifyBuild(target, body))
  return ok(c, { sent: true as const, results }, 200)
})
