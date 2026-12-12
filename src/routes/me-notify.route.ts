import { OpenAPIHono, createRoute } from '@hono/zod-openapi'
import type { AppEnv } from '../app.ts'
import { ErrorCode, err } from '../common/http/error-code.ts'
import { ok } from '../common/http/envelope.ts'
import {
  messageSentSchema,
  notConfiguredResponse,
  okResponse,
  telegramDeliveryResponse,
  unauthorizedResponse,
  validationResponse
} from '../common/http/openapi.ts'
import { validationHook } from '../common/http/validation.ts'
import { meNotifySchema } from '../schemas/me-notify.schema.ts'
import { notifyMe } from '../services/me-notify.service.ts'

const route = createRoute({
  method: 'post',
  path: '/',
  tags: ['Notify me'],
  summary: 'Send a Telegram message with your bot to me',
  description:
    'Like `POST /notify/telegram/messages` but without `chatId`: sends one message with the bot in `botToken` to the ' +
    'owner’s own chat (the server’s `TELEGRAM_CHAT_ID`). `HTML` (default) and `MarkdownV2` are sent as given (you own ' +
    'the markup and escaping); `plain` is shown as written. With `photoUrl` the text is the caption (at most 1024 ' +
    'characters); `buttons` add an inline keyboard. The bot must already have been started in that chat. The bot token ' +
    'is never echoed; a token or chat Telegram rejects gives 502 `TELEGRAM_ERROR`, and 503 `NOT_CONFIGURED` means the ' +
    'server has no chat id.',
  security: [{ Bearer: [] }],
  request: { body: { required: true, content: { 'application/json': { schema: meNotifySchema } } } },
  responses: {
    200: okResponse(messageSentSchema, 'The message was sent; `messageId` is Telegram’s id for it.'),
    401: unauthorizedResponse,
    422: validationResponse,
    502: telegramDeliveryResponse,
    503: notConfiguredResponse
  }
})

/** Mounted at `/notify/telegram/me`, so `authMiddleware` (NOTIFY_API_KEY) guards it. */
export const meNotifyRoute = new OpenAPIHono<AppEnv>({ defaultHook: validationHook }).openapi(route, async (c) => {
  const { botToken, ...content } = c.req.valid('json')
  const chatId = c.env.TELEGRAM_CHAT_ID
  if (!chatId) throw err(503, ErrorCode.NOT_CONFIGURED, 'Telegram chat is not configured.')
  const { messageId } = await notifyMe(c.var.messenger({ botToken, chatId }), content)
  return ok(c, { sent: true as const, messageId }, 200)
})
