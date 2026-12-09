import { z } from 'zod'
import { platformsField } from './notify.schema.ts'

/** Telegram's message limit; the raw length bounds the parsed length, so HTML mode needs no truncation. */
export const MAX_CUSTOM_TEXT = 4096

/** Unknown keys (e.g. a caller-supplied chat id) are stripped, not rejected. */
export const customNotifySchema = z.object({
  text: z
    .string('Must be a string.')
    .trim()
    .min(1, 'Required.')
    .max(MAX_CUSTOM_TEXT, `Must be at most ${MAX_CUSTOM_TEXT} characters.`),
  format: z.enum(['plain', 'html'], 'Must be plain or html.').default('plain'),
  platforms: platformsField
})

export type CustomNotifyInput = z.infer<typeof customNotifySchema>
