import { createMiddleware } from 'hono/factory'
import type { AppEnv } from '../../app.ts'
import { ErrorCode, err } from '../http/error-code.ts'

const encoder = new TextEncoder()

async function digest(value: string): Promise<Uint8Array> {
  return new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(value)))
}

/** Constant-time comparison: both sides are hashed to 32 bytes, so length is hidden too. */
async function safeEqual(a: string, b: string): Promise<boolean> {
  const [x, y] = await Promise.all([digest(a), digest(b)])
  let diff = 0
  for (let i = 0; i < x.length; i++) diff |= x[i]! ^ y[i]!
  return diff === 0
}

const BEARER = /^Bearer (.*)$/

/** Requires `Authorization: Bearer <NOTIFY_API_KEY>`. Every failure is the same 401; no configured key fails closed. */
export const authMiddleware = createMiddleware<AppEnv>(async (c, next) => {
  const expected = c.env.NOTIFY_API_KEY
  const supplied = BEARER.exec(c.req.header('authorization') ?? '')?.[1]
  // Always compare, even when the header is missing, so timing does not reveal why it failed.
  const equal = await safeEqual(supplied ?? '', expected ?? '')
  if (!expected || supplied === undefined || !equal) {
    throw err(401, ErrorCode.UNAUTHORIZED, 'Invalid or missing API key.')
  }
  await next()
})
