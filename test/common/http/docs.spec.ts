import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp } from '../../../src/app.ts'
import { InMemoryNotificationRepository } from '../../../src/common/testing/fakes.ts'

const USER = 'docs-user'
const PASSWORD = 'docs-pass-0123456789'
const on = { SWAGGER_ENABLED: 'true', SWAGGER_USER: USER, SWAGGER_PASSWORD: PASSWORD } as unknown as Env
const basic = (u: string, p: string) => ({ authorization: `Basic ${btoa(`${u}:${p}`)}` })
const good = basic(USER, PASSWORD)

const app = () => createApp({ notifications: new InMemoryNotificationRepository() })
const get = (path: string, headers: Record<string, string> = {}, env: Env = on) => app().request(path, { headers }, env)

afterEach(() => vi.restoreAllMocks())

describe('docs are off unless enabled', () => {
  it.each(['/docs', '/docs-json'])('answers 404 NOT_FOUND on %s by default', async (path) => {
    for (const env of [{}, { SWAGGER_ENABLED: 'false' }, { SWAGGER_ENABLED: 'TRUE' }, { SWAGGER_ENABLED: '1' }]) {
      const res = await get(path, {}, { ...env, SWAGGER_USER: USER, SWAGGER_PASSWORD: PASSWORD } as unknown as Env)
      expect(res.status).toBe(404)
      expect(((await res.json()) as any).error.code).toBe('NOT_FOUND')
    }
  })

  it('does not disclose the docs to valid credentials when disabled', async () => {
    const res = await get('/docs', good, { ...on, SWAGGER_ENABLED: 'false' } as unknown as Env)
    expect(res.status).toBe(404)
    expect(res.headers.has('WWW-Authenticate')).toBe(false)
  })
})

describe('docs are behind Basic auth', () => {
  it.each(['/docs', '/docs-json'])('rejects a request without credentials on %s', async (path) => {
    const res = await get(path)
    expect(res.status).toBe(401)
    expect(res.headers.get('WWW-Authenticate')).toBe('Basic realm="Telegram Notifier API docs"')
  })

  it('rejects wrong credentials, a wrong scheme and malformed headers', async () => {
    for (const headers of [
      basic(USER, 'wrong'),
      basic('wrong', PASSWORD),
      { authorization: `Bearer ${PASSWORD}` },
      { authorization: 'Basic !!!not-base64' },
      { authorization: `Basic ${btoa('no-colon')}` }
    ]) {
      expect((await get('/docs-json', headers)).status).toBe(401)
    }
  })

  it('accepts a password that itself contains a colon', async () => {
    const env = { ...on, SWAGGER_PASSWORD: 'a:b:c' } as unknown as Env
    expect((await get('/docs-json', basic(USER, 'a:b:c'), env)).status).toBe(200)
  })

  it('serves an OpenAPI 3.1 document with the right credentials', async () => {
    const res = await get('/docs-json', good)
    expect(res.status).toBe(200)
    const doc = (await res.json()) as any
    expect(doc.openapi).toBe('3.1.0')
    expect(doc.info.title).toBe('Telegram Notifier API')
  })

  it('serves a Swagger UI page that loads /docs-json', async () => {
    const res = await get('/docs', good)
    expect(res.status).toBe(200)
    expect(res.headers.get('content-type')).toContain('text/html')
    expect(await res.text()).toContain('/docs-json')
  })

  it('fails closed when a credential is not configured', async () => {
    for (const env of [
      { ...on, SWAGGER_PASSWORD: '' },
      { ...on, SWAGGER_USER: '' },
      { SWAGGER_ENABLED: 'true' }
    ] as unknown as Env[]) {
      expect((await get('/docs', basic('', ''), env)).status).toBe(401)
      expect((await get('/docs-json', good, env)).status).toBe(401)
    }
  })

  it('never exposes the credentials in responses or logs', async () => {
    const spies = (['log', 'info', 'warn', 'error', 'debug'] as const).map((m) => vi.spyOn(console, m).mockImplementation(() => {}))
    const bodies: string[] = []
    for (const headers of [{}, basic(USER, 'guess-password'), good]) bodies.push(await (await get('/docs-json', headers)).text())
    bodies.push(await (await get('/docs', {}, {} as unknown as Env)).text())
    const out = bodies.join('') + JSON.stringify(spies.map((s) => s.mock.calls))
    expect(out).not.toContain(PASSWORD)
    expect(out).not.toContain('guess-password')
  })
})

describe('the API stays public where it was', () => {
  it('keeps /health public and /notify behind its own key (not the docs login)', async () => {
    expect((await get('/health')).status).toBe(200)
    const res = await get('/notify', good)
    expect(res.status).toBe(401)
    expect(((await res.json()) as any).error.message).toBe('Invalid or missing API key.')
  })
})
