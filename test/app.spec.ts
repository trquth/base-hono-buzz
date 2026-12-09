import { expect, it } from 'vitest'
import { createApp } from '../src/app.ts'
import { InMemoryNotificationRepository } from '../src/common/testing/fakes.ts'

it('GET / answers exactly like GET /health', async () => {
  const app = createApp({ notifications: new InMemoryNotificationRepository() })
  const [root, health] = await Promise.all([app.request('/'), app.request('/health')])
  expect(root.status).toBe(200)
  const [r, h] = (await Promise.all([root.json(), health.json()])) as { data: unknown }[]
  expect(r).toMatchObject({ success: true, data: { status: 'ok', version: expect.any(String) }, message: 'OK' })
  expect(r.data).toEqual(h.data)
})

it('injects the given repository into the request context', async () => {
  const fake = new InMemoryNotificationRepository()
  const app = createApp({ notifications: fake })
  app.get('/probe', async (c) => {
    await c.var.notifications.send('ping')
    return c.text('ok')
  })
  expect((await app.request('/probe')).status).toBe(200)
  expect(fake.sent).toEqual(['ping'])
})

it('builds the Telegram repository from the Worker bindings by default', async () => {
  const app = createApp()
  app.get('/probe', async (c) => c.text(c.var.notifications.constructor.name))
  const res = await app.request('/probe', {}, { TELEGRAM_BOT_TOKEN: 't', TELEGRAM_CHAT_ID: 'c' })
  expect(await res.text()).toBe('TelegramNotificationRepository')
})
