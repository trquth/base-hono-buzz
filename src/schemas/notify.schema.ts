import { z } from 'zod'

const text = (max: number) => z.string().trim().min(1, 'Required.').max(max, `Must be at most ${max} characters.`)

const httpsUrl = z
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
  failedStage: text(200).optional()
})

export type NotifyInput = z.infer<typeof notifySchema>
