import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp } from '../../../src/app.ts'
import { PLATFORMS } from '../../../src/common/notify/platform.ts'
import { InMemoryNotificationRepository } from '../../../src/common/testing/fakes.ts'

const KEY = 'k'.repeat(32)
const env = { NOTIFY_API_KEY: KEY } as unknown as Env
const build = { status: 'success', repo: 'a/b', branch: 'main', commit: 'abcdef0', workflow: 'CI', runUrl: 'https://x.dev/1' }
const paths = ['/notify', '/notify/custom', ...PLATFORMS.flatMap((p) => [`/notify/${p}/build`, `/notify/${p}/custom`])]
const bodyFor = (path: string) => (path === '/notify' || path.endsWith('/build') ? build : { text: 'hi' })

function setup() {
  const fakes = PLATFORMS.map((p) => new InMemoryNotificationRepository(undefined, p))
  const app = createApp({ notifiers: fakes })
  const post = (path: string, headers: Record<string, string>, e: Env = env, body: unknown = bodyFor(path)) =>
    app.request(path, { method: 'POST', body: JSON.stringify(body), headers: { 'content-type': 'application/json', ...headers } }, e)
  return { post, sentCount: () => fakes.reduce((n, f) => n + f.sent.length, 0) }
}
const bearer = (key: string) => ({ authorization: `Bearer ${key}` })

const expected401 = {
  success: false,
  error: { code: 'UNAUTHORIZED', message: 'Invalid or missing API key.' },
  timestamp: expect.any(String)
}

afterEach(() => vi.restoreAllMocks())

describe('one NOTIFY_API_KEY for every notify endpoint', () => {
  it.each(paths)('accepts the key on POST %s', async (path) => {
    const { post } = setup()
    expect((await post(path, bearer(KEY))).status).toBe(200)
  })

  it.each(paths)('answers the same 401 for a missing header, a wrong key and a wrong scheme on POST %s', async (path) => {
    const { post, sentCount } = setup()
    for (const headers of [{}, bearer('nope'), { authorization: `Basic ${KEY}` }]) {
      const res = await post(path, headers)
      expect(res.status).toBe(401)
      expect(await res.json()).toEqual(expected401)
    }
    expect(sentCount()).toBe(0)
  })

  it.each(paths)('refuses POST %s when no key is configured, even with an empty bearer value', async (path) => {
    const { post, sentCount } = setup()
    for (const e of [{}, { NOTIFY_API_KEY: '' }]) {
      for (const headers of [bearer(''), bearer('undefined'), bearer(KEY)]) {
        expect((await post(path, headers, e as unknown as Env)).status).toBe(401)
      }
    }
    expect(sentCount()).toBe(0)
  })

  it('checks the key before validating the body', async () => {
    const { post, sentCount } = setup()
    expect((await post('/notify/slack/build', bearer('wrong'), env, {})).status).toBe(401)
    expect((await post('/notify/slack/build', bearer(KEY), env, {})).status).toBe(422)
    expect(sentCount()).toBe(0)
  })

  it('answers 404 for an unknown path only after authentication', async () => {
    const { post } = setup()
    expect((await post('/notify/whatsapp/build', bearer('wrong'))).status).toBe(401)
    expect((await post('/notify/whatsapp/build', bearer(KEY))).status).toBe(404)
  })

  it('never puts the key in a response or log', async () => {
    const spies = (['log', 'info', 'warn', 'error'] as const).map((m) => vi.spyOn(console, m).mockImplementation(() => {}))
    const { post } = setup()
    const out: string[] = []
    for (const path of paths) for (const headers of [{}, bearer('wrong'), bearer(KEY)]) out.push(await (await post(path, headers)).text())
    expect(out.join('')).not.toContain(KEY)
    expect(JSON.stringify(spies.flatMap((s) => s.mock.calls))).not.toContain(KEY)
  })
})
