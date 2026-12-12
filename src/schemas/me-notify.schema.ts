import { z } from '@hono/zod-openapi'
import { checkCaptionLength, telegramContentShape } from './telegram-message.schema.ts'

/**
 * The body of POST /notify/telegram/me: the same dynamic content as POST /notify/telegram/messages (`parseMode`,
 * `photoUrl`, `buttons`) with the caller's bot, but no `chatId`: the chat is always the server's own
 * (`TELEGRAM_CHAT_ID`), and unknown keys (a chat id, platforms) are stripped.
 */
export const meNotifySchema = z.object(telegramContentShape).superRefine(checkCaptionLength)

export type MeNotifyInput = z.infer<typeof meNotifySchema>
