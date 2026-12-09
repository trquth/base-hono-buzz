import { zValidator } from '@hono/zod-validator'
import { Hono } from 'hono'
import type { AppEnv } from '../app.ts'
import { ok } from '../common/http/envelope.ts'
import { validationHook } from '../common/http/validation.ts'
import { notifySchema } from '../schemas/notify.schema.ts'
import { notifyBuild } from '../services/notify.service.ts'

export const notifyRoute = new Hono<AppEnv>().post('/', zValidator('json', notifySchema, validationHook), async (c) => {
  await notifyBuild(c.var.notifications, c.req.valid('json'))
  return ok(c, { sent: true })
})
