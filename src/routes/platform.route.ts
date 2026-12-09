import { OpenAPIHono, createRoute } from '@hono/zod-openapi'
import type { AppEnv } from '../app.ts'
import { ok } from '../common/http/envelope.ts'
import {
  deliveryResponse,
  notConfiguredResponse,
  okResponse,
  platformSentSchema,
  unauthorizedResponse,
  validationResponse
} from '../common/http/openapi.ts'
import { validationHook } from '../common/http/validation.ts'
import type { Platform } from '../common/notify/platform.ts'
import { customNotifySchema } from '../schemas/custom-notify.schema.ts'
import { notifySchema } from '../schemas/notify.schema.ts'
import { notifyCustom } from '../services/custom-notify.service.ts'
import { deliver, selectPlatform } from '../services/notify-targets.ts'
import { notifyBuild } from '../services/notify.service.ts'

const LABEL: Record<Platform, string> = { telegram: 'Telegram', slack: 'Slack', discord: 'Discord' }

const responses = (label: string) => ({
  200: okResponse(platformSentSchema, `The message was sent to ${label}.`),
  401: unauthorizedResponse,
  422: validationResponse,
  502: deliveryResponse,
  503: notConfiguredResponse
})

/**
 * `POST /build` and `POST /custom` for one platform, mounted at `/notify/<platform>`. They send to that platform only
 * and reuse the same services as the fan-out routes. The custom body has `format` only where it means something
 * (Telegram's HTML); Slack and Discord take plain text.
 */
export function createPlatformRoutes(platform: Platform): OpenAPIHono<AppEnv> {
  const label = LABEL[platform]
  const tags = [label]
  const security = [{ Bearer: [] }]

  const buildSchema = notifySchema.omit({ platforms: true })
  const customSchema =
    platform === 'telegram'
      ? customNotifySchema.omit({ platforms: true })
      : customNotifySchema.omit({ platforms: true, format: true })

  const build = createRoute({
    method: 'post',
    path: '/build',
    tags,
    summary: `Report a finished build to ${label}`,
    description: `Sends the build summary to ${label} only (the destination is fixed by the server). Answers 503 if ${label} is not configured.`,
    security,
    request: { body: { required: true, content: { 'application/json': { schema: buildSchema } } } },
    responses: responses(label)
  })

  const custom = createRoute({
    method: 'post',
    path: '/custom',
    tags,
    summary: `Send custom content to ${label}`,
    description:
      platform === 'telegram'
        ? "Sends the text to Telegram only. `plain` (default) is shown as written; `html` is Telegram's HTML subset, sent as given, so you own the markup."
        : `Sends the plain text to ${label} only, shown as written.`,
    security,
    request: { body: { required: true, content: { 'application/json': { schema: customSchema } } } },
    responses: responses(label)
  })

  return new OpenAPIHono<AppEnv>({ defaultHook: validationHook })
    .openapi(build, async (c) => {
      const body = c.req.valid('json')
      const target = selectPlatform(c.var.notifiers, platform)
      await deliver([target], (t) => notifyBuild(t, body))
      return ok(c, { sent: true as const, platform }, 200)
    })
    .openapi(custom, async (c) => {
      const body = c.req.valid('json')
      const target = selectPlatform(c.var.notifiers, platform)
      await deliver([target], (t) => notifyCustom(t, { format: 'plain', ...body }))
      return ok(c, { sent: true as const, platform }, 200)
    })
}
