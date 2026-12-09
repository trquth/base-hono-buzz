import type { Hook } from '@hono/zod-validator'
import type { Env as HonoEnv } from 'hono'
import { ErrorCode, err } from './error-code.ts'

/** zValidator hook: every invalid field becomes `{ field, issue }` in a 422 VALIDATION_ERROR. */
export const validationHook: Hook<unknown, HonoEnv, string> = (result) => {
  if (result.success) return
  const details = result.error.issues.map((i) => ({
    field: i.path.map(String).join('.') || '(body)',
    issue: i.message
  }))
  throw err(422, ErrorCode.VALIDATION_ERROR, details[0]?.issue ?? 'Invalid request.', { details })
}
