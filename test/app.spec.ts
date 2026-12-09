import { expect, it } from 'vitest'
import { createApp } from '../src/app.ts'
import { InMemoryNotificationRepository } from '../src/common/testing/fakes.ts'

it('GET / answers exactly like GET /health', async () => {
  const app = createApp({ notifiers: [new InMemoryNotificationRepository()] })
  const [root, health] = await Promise.all([app.request('/'), app.request('/health')])
  expect(root.status).toBe(200)
  const [r, h] = (await Promise.all([root.json(), health.json()])) as { data: unknown }[]
  expect(r).toMatchObject({ success: true, data: { status: 'ok', version: expect.any(String) }, message: 'OK' })
  expect(r.data).toEqual(h.data)
})

it('injects the given repositories into the request context', async () => {
  const fake = new InMemoryNotificationRepository()
  const app = createApp({ notifiers: [fake] })
  app.get('/probe', async (c) => {
    await c.var.notifiers[0]!.send('ping')
    return c.text('ok')
  })
  expect((await app.request('/probe')).status).toBe(200)
  expect(fake.sent).toEqual(['ping'])
})

it('builds a repository per configured platform from the Worker bindings by default', async () => {
  const app = createApp()
  app.get('/probe', async (c) => c.json(c.var.notifiers.map((n) => n.constructor.name)))
  const env = {
    TELEGRAM_BOT_TOKEN: 't',
    TELEGRAM_CHAT_ID: 'c',
    SLACK_WEBHOOK_URL: 'https://hooks.slack.com/services/T/B/x',
    DISCORD_WEBHOOK_URL: 'https://discord.com/api/webhooks/1/x'
  }
  const res = await app.request('/probe', {}, env)
  expect(await res.json()).toEqual([
    'TelegramNotificationRepository',
    'SlackNotificationRepository',
    'DiscordNotificationRepository'
  ])
})
