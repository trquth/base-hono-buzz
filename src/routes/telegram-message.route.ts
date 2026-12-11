import { OpenAPIHono, createRoute } from '@hono/zod-openapi'
import type { AppEnv } from '../app.ts'
import { ok } from '../common/http/envelope.ts'
import {
  messageSentSchema,
  okResponse,
  telegramDeliveryResponse,
  unauthorizedResponse,
  validationResponse
} from '../common/http/openapi.ts'
import { validationHook } from '../common/http/validation.ts'
import { telegramMessageSchema } from '../schemas/telegram-message.schema.ts'
import { sendDirectMessage } from '../services/telegram-message.service.ts'

const route = createRoute({
  method: 'post',
  path: '/messages',
  tags: ['Telegram messages'],
  summary: 'Send a Telegram message with your bot to any chat',
  description:
    'Sends one message with the bot in `botToken` to `chatId`, so presses on its buttons reach that bot’s own ' +
    'webhook. `HTML` (default) and `MarkdownV2` are sent as given (you own the markup and escaping); `plain` is shown ' +
    'as written. With `photoUrl` the text is the caption (at most 1024 characters). Link previews are off. The bot ' +
    'token and chat id are never echoed; a token or chat Telegram rejects gives 502 `TELEGRAM_ERROR`.',
  security: [{ Bearer: [] }],
  request: {
    body: { required: true, content: { 'application/json': { schema: telegramMessageSchema } } }
  },
  responses: {
    200: okResponse(messageSentSchema, 'The message was sent; `messageId` is Telegram’s id for it.'),
    401: unauthorizedResponse,
    422: validationResponse,
    502: telegramDeliveryResponse
  }
})

/** Mounted at `/notify/telegram`, so `authMiddleware` (NOTIFY_API_KEY) guards it. */
export const telegramMessageRoute = new OpenAPIHono<AppEnv>({ defaultHook: validationHook }).openapi(route, async (c) => {
  const { botToken, chatId, ...content } = c.req.valid('json')
  const { messageId } = await sendDirectMessage(c.var.messenger({ botToken, chatId }), content)
  return ok(c, { sent: true as const, messageId }, 200)
})
