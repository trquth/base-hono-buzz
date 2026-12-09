import { OpenAPIHono, createRoute, z } from '@hono/zod-openapi'
import type { AppEnv } from '../app.ts'
import { ok } from '../common/http/envelope.ts'
import { deliveryResponse, okResponse, sentSchema, unauthorizedResponse, validationResponse } from '../common/http/openapi.ts'
import { validationHook } from '../common/http/validation.ts'
import { customNotifySchema } from '../schemas/custom-notify.schema.ts'
import { assertFormatSupported, notifyCustom } from '../services/custom-notify.service.ts'
import { deliver, selectTargets } from '../services/notify-targets.ts'

const route = createRoute({
  method: 'post',
  path: '/',
  tags: ['Custom notification'],
  summary: 'Send custom content',
  description:
    'Sends the given text to the configured platforms (Telegram, Slack, Discord): every configured one, or those named in `platforms`. ' +
    '`plain` (default) is shown as written. `html` is Telegram-only (422 if another platform is targeted): it is sent as given ' +
    "with Telegram's HTML subset, so you own the markup, and malformed HTML is rejected by Telegram. " +
    'The destinations cannot be chosen by the caller.',
  security: [{ Bearer: [] }],
  request: { body: { required: true, content: { 'application/json': { schema: customNotifySchema } } } },
  responses: {
    200: okResponse(sentSchema, 'The message was sent to at least one platform; `results` says which.'),
    401: unauthorizedResponse,
    422: validationResponse,
    502: deliveryResponse
  }
})

export const customNotifyRoute = new OpenAPIHono<AppEnv>({ defaultHook: validationHook }).openapi(route, async (c) => {
  const body = c.req.valid('json')
  const targets = selectTargets(c.var.notifiers, body.platforms)
  assertFormatSupported(targets, body.format)
  const results = await deliver(targets, (target) => notifyCustom(target, body))
  return ok(c, { sent: true as const, results }, 200)
})
