import { z } from '@hono/zod-openapi'
import { MAX_CAPTION_LENGTH, MAX_MESSAGE_LENGTH } from '../lib/telegram.ts'
import { httpsUrl } from './notify.schema.ts'

const MAX_ROWS = 10
const MAX_BUTTONS_PER_ROW = 8
const MAX_CALLBACK_BYTES = 64
const encoder = new TextEncoder()

/** A Telegram bot token as @BotFather issues it: `<bot id>:<secret>`. */
export const BOT_TOKEN = /^\d{1,20}:[A-Za-z0-9_-]{20,80}$/

/** A numeric chat id (negative for groups and channels) or a public `@channel_name`. */
export const CHAT_ID = /^(-?\d{1,20}|@[A-Za-z][A-Za-z0-9_]{3,31})$/

const CHAT_ID_ISSUE = 'Must be a numeric chat id or an @channel name.'

const buttonSchema = z
  .object({
    text: z.string('Must be a string.').trim().min(1, 'Required.').max(64, 'Must be at most 64 characters.'),
    callbackData: z
      .string('Must be a string.')
      .min(1, 'Required.')
      .refine((v) => encoder.encode(v).length <= MAX_CALLBACK_BYTES, `Must be at most ${MAX_CALLBACK_BYTES} bytes.`)
      .optional(),
    url: httpsUrl.optional()
  })
  .refine((b) => (b.callbackData === undefined) !== (b.url === undefined), {
    message: 'Give exactly one of callbackData or url.',
    path: ['callbackData']
  })

/**
 * The content fields shared by POST /notify/telegram/messages and POST /notify/telegram/me: the bot and what to send.
 * Issue messages are fixed strings, so a rejected bot token is never echoed back.
 */
export const telegramContentShape = {
  botToken: z
    .string('Must be a string.')
    .trim()
    .regex(BOT_TOKEN, 'Must be a Telegram bot token (<bot id>:<secret>).')
    .openapi({ example: '123456789:AAExampleExampleExampleExample', description: 'The bot that sends. Never echoed.' }),
  text: z
    .string('Must be a string.')
    .trim()
    .min(1, 'Required.')
    .max(MAX_MESSAGE_LENGTH, `Must be at most ${MAX_MESSAGE_LENGTH} characters.`),
  parseMode: z.enum(['HTML', 'MarkdownV2', 'plain'], 'Must be HTML, MarkdownV2 or plain.').default('HTML'),
  photoUrl: httpsUrl.optional(),
  buttons: z
    .array(
      z
        .array(buttonSchema)
        .min(1, 'A row needs at least one button.')
        .max(MAX_BUTTONS_PER_ROW, `At most ${MAX_BUTTONS_PER_ROW} buttons per row.`)
    )
    .min(1, 'Give at least one row, or leave buttons out.')
    .max(MAX_ROWS, `At most ${MAX_ROWS} rows.`)
    .optional()
}

/** With a photo the text is the caption, which Telegram limits to 1024 characters. */
export function checkCaptionLength(body: { text: string; photoUrl?: string | undefined }, ctx: z.RefinementCtx): void {
  if (body.photoUrl !== undefined && body.text.length > MAX_CAPTION_LENGTH) {
    ctx.addIssue({
      code: 'custom',
      path: ['text'],
      message: `Must be at most ${MAX_CAPTION_LENGTH} characters with a photo.`
    })
  }
}

/**
 * The body of POST /notify/telegram/messages: the bot, the chat and the content, all chosen by the caller (who holds
 * NOTIFY_API_KEY).
 */
export const telegramMessageSchema = z
  .object({
    botToken: telegramContentShape.botToken,
    chatId: z
      .union([z.number().int().transform(String), z.string().trim()], CHAT_ID_ISSUE)
      .pipe(z.string().regex(CHAT_ID, CHAT_ID_ISSUE))
      .openapi({ example: '-1001234567890', description: 'A numeric chat id (negative for groups) or @channel_name.' }),
    text: telegramContentShape.text,
    parseMode: telegramContentShape.parseMode,
    photoUrl: telegramContentShape.photoUrl,
    buttons: telegramContentShape.buttons
  })
  .superRefine(checkCaptionLength)

export type TelegramMessageInput = z.infer<typeof telegramMessageSchema>
