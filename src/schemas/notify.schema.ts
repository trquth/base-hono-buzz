import { z } from 'zod'
import { PLATFORMS } from '../common/notify/platform.ts'

const text = (max: number) => z.string().trim().min(1, 'Required.').max(max, `Must be at most ${max} characters.`)

/** An https URL of at most 500 characters. */
export const httpsUrl = z
  .string()
  .trim()
  .max(500, 'Must be at most 500 characters.')
  .refine((v) => {
    try {
      return new URL(v).protocol === 'https:'
    } catch {
      return false
    }
  }, 'Must be an https URL.')

/** Optional: which platforms to send to. Omitted means every platform the server has configured. */
export const platformsField = z
  .array(z.enum(PLATFORMS, 'Must be telegram, slack or discord.'))
  .min(1, 'Name at least one platform.')
  .max(PLATFORMS.length, `At most ${PLATFORMS.length} platforms.`)
  .optional()

/** Unknown keys (e.g. a caller-supplied chat id) are stripped, not rejected. */
export const notifySchema = z.object({
  status: z.enum(['success', 'failure', 'cancelled'], 'Must be success, failure or cancelled.'),
  repo: text(200),
  branch: text(200),
  commit: text(64),
  workflow: text(200),
  runUrl: httpsUrl,
  message: z.string().trim().max(1000, 'Must be at most 1000 characters.').optional(),
  project: text(200).optional(),
  actor: text(100).optional(),
  liveUrl: httpsUrl.optional(),
  failedStage: text(200).optional(),
  platforms: platformsField
})

export type NotifyInput = z.infer<typeof notifySchema>
