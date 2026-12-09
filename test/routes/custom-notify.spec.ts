import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp } from '../../src/app.ts'
import { ErrorCode, err } from '../../src/common/http/error-code.ts'
import { InMemoryNotificationRepository } from '../../src/common/testing/fakes.ts'

const KEY = 'k'.repeat(32)
const BOT_TOKEN = '123456:BOT-SECRET'
const env = { NOTIFY_API_KEY: KEY, TELEGRAM_BOT_TOKEN: BOT_TOKEN, TELEGRAM_CHAT_ID: '-1' } as unknown as Env

function setup(failWith?: Error) {
  const fake = new InMemoryNotificationRepository(failWith)
  const app = createApp({ notifiers: [fake] })
  const send = (body: unknown, auth: string | null = `Bearer ${KEY}`) =>
    app.request(
      '/notify/custom',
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

describe('POST /notify/custom', () => {
  it('sends plain text and answers { sent: true } in the envelope', async () => {
    const { fake, send } = setup()
    const res = await send({ text: 'Deploy finished in 42s' })
    expect(res.status).toBe(200)
    const body = (await res.json()) as any
    expect(body).toMatchObject({ success: true, data: { sent: true }, message: 'OK' })
    expect(typeof body.timestamp).toBe('string')
    expect(fake.sent).toEqual(['Deploy finished in 42s'])
    expect(fake.sentWith).toEqual([{ markup: false }])
  })

  it('sends html as given', async () => {
    const { fake, send } = setup()
    const text = '<a href="https://example.com">link</a> &amp; <code>x</code>'
    expect((await send({ text, format: 'html' })).status).toBe(200)
    expect(fake.sent).toEqual([text])
    expect(fake.sentWith).toEqual([{ markup: true }])
  })

  it('accepts exactly 4096 characters', async () => {
    const { send } = setup()
    expect((await send({ text: 'x'.repeat(4096) })).status).toBe(200)
  })

  it.each([
    ['missing text', {}, 'text'],
    ['empty text', { text: '' }, 'text'],
    ['whitespace text', { text: '   ' }, 'text'],
    ['too long text', { text: 'x'.repeat(4097) }, 'text'],
    ['unknown format', { text: 'hi', format: 'markdown' }, 'format']
  ])('answers 422 with details for %s and sends nothing', async (_n, body, field) => {
    const { fake, send } = setup()
    const res = await send(body)
    expect(res.status).toBe(422)
    const json = (await res.json()) as any
    expect(json.error.code).toBe('VALIDATION_ERROR')
    expect(json.error.details.map((d: any) => d.field)).toContain(field)
    expect(fake.sent).toEqual([])
  })

  it('answers 422 for a body that is not JSON', async () => {
    const { fake, send } = setup()
    const res = await send('not json')
    expect(res.status).toBe(422)
    expect(((await res.json()) as any).error.code).toBe('VALIDATION_ERROR')
    expect(fake.sent).toEqual([])
  })

  it.each([
    ['no header', null],
    ['wrong key', 'Bearer wrong'],
    ['wrong scheme', `Basic ${KEY}`]
  ])('answers 401 for %s, even with an invalid body, and sends nothing', async (_n, auth) => {
    const { fake, send } = setup()
    for (const body of [{ text: 'hi' }, {}]) {
      const res = await send(body, auth)
      expect(res.status).toBe(401)
      expect(((await res.json()) as any).error.code).toBe('UNAUTHORIZED')
    }
    expect(fake.sent).toEqual([])
  })

  it('ignores fields that name a chat, bot or token', async () => {
    const { fake, send } = setup()
    expect((await send({ text: 'hi', chatId: '999', botToken: 'evil' })).status).toBe(200)
    expect(fake.sent).toEqual(['hi'])
  })

  it('answers 502 TELEGRAM_ERROR when delivery fails', async () => {
    const { send } = setup(err(502, ErrorCode.TELEGRAM_ERROR, 'Could not send the Telegram message.'))
    const res = await send({ text: 'hi' })
    expect(res.status).toBe(502)
    expect(((await res.json()) as any).error.code).toBe('TELEGRAM_ERROR')
  })

  it('never leaks the bot token or API key in responses or console output', async () => {
    const spies = (['log', 'info', 'warn', 'error'] as const).map((m) => vi.spyOn(console, m).mockImplementation(() => {}))
    const outputs: string[] = []
    for (const s of [setup(), setup(err(502, ErrorCode.TELEGRAM_ERROR, 'Could not send the Telegram message.'))]) {
      for (const [body, auth] of [[{ text: 'hi' }, undefined], [{}, undefined], [{ text: 'hi' }, 'Bearer wrong']] as const) {
        outputs.push(await (await s.send(body, auth)).text())
      }
    }
    const logged = JSON.stringify(spies.flatMap((s) => s.mock.calls))
    for (const secret of [BOT_TOKEN, KEY]) {
      expect(outputs.join('')).not.toContain(secret)
      expect(logged).not.toContain(secret)
    }
  })
})
