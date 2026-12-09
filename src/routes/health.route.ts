import { Hono } from 'hono'
import type { AppEnv } from '../app.ts'
import { ok } from '../common/http/envelope.ts'
import { VERSION } from '../common/version.ts'

export const healthRoute = new Hono<AppEnv>()
  // `/` answers exactly like `/health`.
  .get('/', (c) => ok(c, { status: 'ok', version: VERSION }))
  .get('/health', (c) => ok(c, { status: 'ok', version: VERSION }))
