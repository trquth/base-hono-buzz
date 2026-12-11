import { z } from '@hono/zod-openapi'
import { PLATFORMS } from '../notify/platform.ts'

/** `{ success: true, data, message, timestamp }`, documented for a given `data` schema. */
export const successEnvelopeSchema = <T extends z.ZodType>(data: T) =>
  z.object({
    success: z.literal(true),
    data,
    message: z.string().openapi({ example: 'OK' }),
    timestamp: z.string().openapi({ example: '2026-12-09T10:00:00.000Z' })
  })

/** `{ success: false, error: { code, message, details?, ... }, timestamp }`. */
export const errorEnvelopeSchema = z.object({
  success: z.literal(false),
  error: z
    .object({
      code: z.string().openapi({ example: 'VALIDATION_ERROR' }),
      message: z.string(),
      details: z.array(z.object({ field: z.string(), issue: z.string() })).optional()
    })
    .catchall(z.unknown()),
  timestamp: z.string().openapi({ example: '2026-12-09T10:00:00.000Z' })
})

const errorResponse = (description: string) => ({
  description,
  content: { 'application/json': { schema: errorEnvelopeSchema } }
})

/** A 200 response carrying the success envelope. */
export const okResponse = <T extends z.ZodType>(data: T, description = 'Success') => ({
  description,
  content: { 'application/json': { schema: successEnvelopeSchema(data) } }
})

export const unauthorizedResponse = errorResponse('Missing or invalid API key (`UNAUTHORIZED`).')
export const validationResponse = errorResponse('Invalid request body (`VALIDATION_ERROR`, with `error.details`).')
export const deliveryResponse = errorResponse(
  'No platform could deliver the message (`TELEGRAM_ERROR`, `SLACK_ERROR`, `DISCORD_ERROR`, or `NOTIFICATION_ERROR` with `error.platforms` when several failed).'
)

/** `data` of a successful call on a platform endpoint. */
export const platformSentSchema = z.object({ sent: z.literal(true), platform: z.enum(PLATFORMS) })

export const notConfiguredResponse = errorResponse('The platform is not configured on the server (`NOT_CONFIGURED`).')

/** `data` of a successful notify call: `results` says, per platform, whether the message was sent. */
export const sentSchema = z.object({
  sent: z.literal(true),
  results: z
    .partialRecord(z.enum(PLATFORMS), z.enum(['sent', 'failed']))
    .openapi({ example: { telegram: 'sent', slack: 'sent' } })
})

/** `data` of a successful POST /notify/telegram/messages. */
export const messageSentSchema = z.object({
  sent: z.literal(true),
  messageId: z.number().int().openapi({ example: 42 })
})

export const telegramDeliveryResponse = errorResponse(
  'Telegram did not accept the message (`TELEGRAM_ERROR`, with `retryAfterSeconds` and `Retry-After` when rate limited).'
)
