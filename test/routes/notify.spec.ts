import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp } from '../../src/app.ts'
import { ErrorCode, err } from '../../src/common/http/error-code.ts'
import { InMemoryNotificationRepository } from '../../src/common/testing/fakes.ts'

const KEY = 'k'.repeat(32)
const BOT_TOKEN = '123456:BOT-SECRET'
const env = { NOTIFY_API_KEY: KEY, TELEGRAM_BOT_TOKEN: BOT_TOKEN, TELEGRAM_CHAT_ID: '-1' } as unknown as Env

const valid = {
  status: 'success',
  repo: 'acme/app',
  branch: 'main',
  commit: '0123456789abcdef',
  workflow: 'CI',
  runUrl: 'https://github.com/acme/app/actions/runs/1'
}

function setup(failWith?: Error) {
  const fake = new InMemoryNotificationRepository(failWith)
  const app = createApp({ notifications: fake })
  const send = (body: unknown, auth: string | null = `Bearer ${KEY}`) =>
    app.request(
      '/notify',
      {
        method: 'POST',
        body: typeof body === 'string' ? body : JSON.stringify(body),
        headers: { 'content-type': 'application/json', ...(auth ? { authorization: auth } : {}) }
      },
      env
    )
  return { fake, send }
}

afterEach(() => vi.restoreAllMocks())

describe('POST /notify', () => {
  it('sends exactly one message and answers { sent: true }', async () => {
    const { fake, send } = setup()
    const res = await send(valid)
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ success: true, data: { sent: true }, message: 'OK', timestamp: expect.any(String) })
    expect(fake.sent).toHaveLength(1)
    expect(fake.sent[0]).toContain('✅ Build succeeded')
  })

  it('includes the optional note', async () => {
    const { fake, send } = setup()
    await send({ ...valid, message: 'Deployed to staging' })
    expect(fake.sent[0]).toContain('Deployed to staging')
  })

  it('writes the status, repo, branch, short commit, workflow and run link for a failure', async () => {
    const { fake, send } = setup()
    await send({ ...valid, status: 'failure' })
    const text = fake.sent[0]!
    expect(text.startsWith('❌ Build failed')).toBe(true)
    for (const part of ['acme/app', 'main', '0123456', 'CI', valid.runUrl]) expect(text).toContain(part)
    expect(text).not.toContain('0123456789')
  })

  it('answers 422 with details and sends nothing for invalid fields', async () => {
    const { fake, send } = setup()
    const res = await send({ ...valid, status: 'done', runUrl: 'http://example.com/run', repo: undefined })
    expect(res.status).toBe(422)
    const body = (await res.json()) as { error: { code: string; details: { field: string }[] } }
    expect(body.error.code).toBe('VALIDATION_ERROR')
    expect(body.error.details.map((d) => d.field).sort()).toEqual(['repo', 'runUrl', 'status'])
    expect(fake.sent).toEqual([])
  })

  it('answers 422 for a message over 1000 characters', async () => {
    const { send } = setup()
    const res = await send({ ...valid, message: 'x'.repeat(1001) })
    expect(res.status).toBe(422)
    expect(((await res.json()) as any).error.details[0].field).toBe('message')
  })

  it('answers 502 TELEGRAM_ERROR when the message cannot be sent, never 200', async () => {
    const { send } = setup(err(502, ErrorCode.TELEGRAM_ERROR, 'Could not send the Telegram message.'))
    const res = await send(valid)
    expect(res.status).toBe(502)
    expect(((await res.json()) as any).error.code).toBe('TELEGRAM_ERROR')
  })

  it('answers 401 without credentials, before validating', async () => {
    const { fake, send } = setup()
    expect((await send(valid, null)).status).toBe(401)
    expect((await send('{not json', null)).status).toBe(401)
    expect(fake.sent).toEqual([])
  })

  it('ignores a caller-supplied chat id or bot token', async () => {
    const { fake, send } = setup()
    const res = await send({ ...valid, chatId: '999', chat_id: '999', botToken: 'evil' })
    expect(res.status).toBe(200)
    expect(fake.sent).toHaveLength(1)
    expect(fake.sent[0]).not.toContain('999')
    expect(fake.sent[0]).not.toContain('evil')
  })

  it('does not accept GET', async () => {
    const { app } = { app: createApp({ notifications: new InMemoryNotificationRepository() }) }
    const res = await app.request('/notify', { headers: { authorization: `Bearer ${KEY}` } }, env)
    expect(res.status).toBe(404)
  })

  it('never exposes the bot token or API key, on success or failure', async () => {
    const spies = (['log', 'info', 'warn', 'error', 'debug'] as const).map((m) => vi.spyOn(console, m).mockImplementation(() => {}))
    const outputs: string[] = []
    for (const s of [setup(), setup(err(502, ErrorCode.TELEGRAM_ERROR, 'Could not send the Telegram message.'))]) {
      for (const body of [valid, { ...valid, status: 'bad' }]) outputs.push(await (await s.send(body)).text())
    }
    const logged = JSON.stringify(spies.map((s) => s.mock.calls))
    for (const secret of [KEY, BOT_TOKEN]) {
      expect(outputs.join('')).not.toContain(secret)
      expect(logged).not.toContain(secret)
    }
  })
})
