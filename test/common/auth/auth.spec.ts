import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp } from '../../../src/app.ts'
import { InMemoryNotificationRepository } from '../../../src/common/testing/fakes.ts'

const KEY = 'k'.repeat(32)
const env = { NOTIFY_API_KEY: KEY } as unknown as Env

function setup() {
  const fake = new InMemoryNotificationRepository()
  const app = createApp({ notifications: fake })
  return { app, fake }
}

const valid = JSON.stringify({
  status: 'success',
  repo: 'acme/app',
  branch: 'main',
  commit: '0123456789abcdef',
  workflow: 'CI',
  runUrl: 'https://github.com/acme/app/actions/runs/1'
})

const post = (app: ReturnType<typeof setup>['app'], headers: Record<string, string> = {}, body = valid, e: Env = env) =>
  app.request('/notify', { method: 'POST', body, headers: { 'content-type': 'application/json', ...headers } }, e)

const expected401 = {
  success: false,
  error: { code: 'UNAUTHORIZED', message: 'Invalid or missing API key.' },
  timestamp: expect.any(String)
}

afterEach(() => vi.restoreAllMocks())

describe('auth', () => {
  it('rejects a missing header', async () => {
    const { app, fake } = setup()
    const res = await post(app)
    expect(res.status).toBe(401)
    expect(await res.json()).toEqual(expected401)
    expect(fake.sent).toEqual([])
  })

  it('answers a wrong key exactly like a missing header', async () => {
    const { app } = setup()
    const missing = await post(app)
    const wrong = await post(app, { authorization: 'Bearer wrong' })
    expect(wrong.status).toBe(401)
    expect(wrong.status).toBe(missing.status)
    const [w, m] = (await Promise.all([wrong.json(), missing.json()])) as { error: unknown }[]
    expect(w.error).toEqual(m.error)
  })

  it('rejects a wrong scheme', async () => {
    const { app } = setup()
    const res = await post(app, { authorization: `Basic ${KEY}` })
    expect(res.status).toBe(401)
    expect(await res.json()).toEqual(expected401)
  })

  it('rejects a key that only shares a prefix or differs in length', async () => {
    const { app } = setup()
    expect((await post(app, { authorization: `Bearer ${KEY.slice(0, -1)}` })).status).toBe(401)
    expect((await post(app, { authorization: `Bearer ${KEY}x` })).status).toBe(401)
  })

  it('passes the request on with the correct key', async () => {
    const { app, fake } = setup()
    const res = await post(app, { authorization: `Bearer ${KEY}` })
    expect(res.status).toBe(200)
    expect(fake.sent).toHaveLength(1)
  })

  it('fails closed when NOTIFY_API_KEY is empty or unset', async () => {
    const { app } = setup()
    for (const e of [{ NOTIFY_API_KEY: '' }, {}] as unknown as Env[]) {
      expect((await post(app, { authorization: 'Bearer ' }, valid, e)).status).toBe(401)
      expect((await post(app, { authorization: 'Bearer anything' }, valid, e)).status).toBe(401)
    }
  })

  it('keeps / and /health public and unknown paths at 404', async () => {
    const { app } = setup()
    expect((await app.request('/', {}, env)).status).toBe(200)
    expect((await app.request('/health', {}, env)).status).toBe(200)
    expect((await app.request('/nope', {}, env)).status).toBe(404)
  })

  it('authenticates before validating the body or sending anything', async () => {
    const { app, fake } = setup()
    const res = await post(app, {}, '{not json')
    expect(res.status).toBe(401)
    expect(fake.sent).toEqual([])
  })

  it('never leaks the configured or supplied key', async () => {
    const spies = (['log', 'info', 'warn', 'error', 'debug'] as const).map((m) => vi.spyOn(console, m))
    const { app } = setup()
    const supplied = 'supplied-secret-value'
    const res = await post(app, { authorization: `Bearer ${supplied}` })
    const text = await res.text()
    expect(text).not.toContain(supplied)
    expect(text).not.toContain(KEY)
    const logged = JSON.stringify(spies.map((s) => s.mock.calls))
    expect(logged).not.toContain(supplied)
    expect(logged).not.toContain(KEY)
  })
})
