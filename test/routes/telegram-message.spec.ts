import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp } from '../../src/app.ts'
import { ErrorCode, err } from '../../src/common/http/error-code.ts'
import { InMemoryMessageRepository } from '../../src/common/testing/fakes.ts'
import type { TelegramCredentials } from '../../src/lib/telegram.ts'

const NOTIFY_KEY = 'n'.repeat(43)
const BOT = '123456789:AAbbccddeeffgghhiijjkkllmmnnoo'
const PATH = '/notify/telegram/messages'

function setup(failWith?: Error) {
  const messengers: InMemoryMessageRepository[] = []
  const app = createApp({
    notifiers: [],
    messenger: (credentials: TelegramCredentials) => {
      const m = new InMemoryMessageRepository(credentials, failWith)
      messengers.push(m)
      return m
    }
  })
  const env = { NOTIFY_API_KEY: NOTIFY_KEY } as unknown as Env
  const post = (body: unknown, key: string | null = NOTIFY_KEY) =>
    app.request(
      PATH,
      {
        method: 'POST',
        body: typeof body === 'string' ? body : JSON.stringify(body),
        headers: { 'content-type': 'application/json', ...(key !== null ? { authorization: `Bearer ${key}` } : {}) }
      },
      env
    )
  const sent = () => messengers.flatMap((m) => m.sent)
  return { post, sent }
}

const errorOf = async (res: Response) => ((await res.json()) as { error: { code: string; message: string } }).error

afterEach(() => vi.unstubAllGlobals())

describe('POST /notify/telegram/messages: sending', () => {
  it('sends an HTML message with the given bot to the given chat and answers { sent, messageId }', async () => {
    const { post, sent } = setup()
    const res = await post({ botToken: BOT, chatId: '-1001234567890', text: '<b>Hello</b>' })
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ success: true, data: { sent: true, messageId: 1 }, message: 'OK', timestamp: expect.any(String) })
    expect(sent()).toEqual([
      { credentials: { botToken: BOT, chatId: '-1001234567890' }, message: { text: '<b>Hello</b>', parseMode: 'HTML' } }
    ])
  })

  it('accepts a numeric chat id and an @channel name', async () => {
    const { post, sent } = setup()
    expect((await post({ botToken: BOT, chatId: -42, text: 'x' })).status).toBe(200)
    expect((await post({ botToken: BOT, chatId: '@my_channel', text: 'x' })).status).toBe(200)
    expect(sent().map((s) => s.credentials.chatId)).toEqual(['-42', '@my_channel'])
  })

  it('passes a MarkdownV2 photo with buttons through', async () => {
    const { post, sent } = setup()
    const buttons = [[{ text: 'Yes', callbackData: 'yes' }, { text: 'Open', url: 'https://example.com' }]]
    const body = { botToken: BOT, chatId: '7', text: '*Hi*', parseMode: 'MarkdownV2', photoUrl: 'https://example.com/a.png', buttons }
    expect((await post(body)).status).toBe(200)
    expect(sent()[0]!.message).toEqual({ text: '*Hi*', parseMode: 'MarkdownV2', photoUrl: 'https://example.com/a.png', buttons })
  })

  it('never echoes the bot token or chat id in the answer', async () => {
    const { post } = setup()
    const raw = await (await post({ botToken: BOT, chatId: '-555', text: 'x' })).text()
    expect(raw).not.toContain(BOT)
    expect(raw).not.toContain('-555')
  })
})

describe('POST /notify/telegram/messages: validation', () => {
  it('answers 422 for a missing or malformed bot token without echoing it, and sends nothing', async () => {
    const { post, sent } = setup()
    for (const botToken of [undefined, '', 'not-a-token', '123:short', 'abc:AAbbccddeeffgghhiijjkkllmm']) {
      const res = await post({ botToken, chatId: '1', text: 'x' })
      expect(res.status).toBe(422)
      const raw = await res.text()
      expect(JSON.parse(raw).error.details[0].field).toBe('botToken')
      if (botToken) expect(raw).not.toContain(botToken)
    }
    expect(sent()).toEqual([])
  })

  it('answers 422 for an invalid chat id', async () => {
    const { post } = setup()
    for (const chatId of [undefined, '', 'abc', '@ab', 1.5, '12 34']) {
      const res = await post({ botToken: BOT, chatId, text: 'x' })
      expect(res.status).toBe(422)
      expect(((await res.json()) as any).error.details[0]).toEqual({
        field: 'chatId',
        issue: 'Must be a numeric chat id or an @channel name.'
      })
    }
  })

  it('answers 422 for a too long caption, an invalid button, body or JSON', async () => {
    const { post, sent } = setup()
    const base = { botToken: BOT, chatId: '1' }
    for (const body of [
      { ...base, text: 'a'.repeat(1025), photoUrl: 'https://x.test/a.png' },
      { ...base, text: 'x', buttons: [[{ text: 'b', callbackData: 'x', url: 'https://x.test' }]] },
      { ...base, text: 'x', buttons: [[{ text: 'b', url: 'http://x.test' }]] },
      { ...base, text: '' },
      { ...base, text: 'x', parseMode: 'Markdown' },
      '{not json'
    ]) {
      const res = await post(body)
      expect(res.status).toBe(422)
      expect((await errorOf(res)).code).toBe('VALIDATION_ERROR')
    }
    expect(sent()).toEqual([])
  })
})

describe('POST /notify/telegram/messages: auth', () => {
  it.each([
    ['no header', null],
    ['a wrong key', 'x'.repeat(43)],
    ['an empty bearer', '']
  ])('answers 401 UNAUTHORIZED for %s, before validating, and sends nothing', async (_, key) => {
    const { post, sent } = setup()
    const res = await post({ text: '' }, key)
    expect(res.status).toBe(401)
    expect(await errorOf(res)).toEqual({ code: 'UNAUTHORIZED', message: 'Invalid or missing API key.' })
    expect(sent()).toEqual([])
  })
})

describe('POST /notify/telegram/messages: delivery failure', () => {
  it('answers 502 TELEGRAM_ERROR', async () => {
    const { post } = setup(err(502, ErrorCode.TELEGRAM_ERROR, 'Could not send the Telegram message.'))
    const res = await post({ botToken: BOT, chatId: '1', text: 'x' })
    expect(res.status).toBe(502)
    expect(await errorOf(res)).toEqual({ code: 'TELEGRAM_ERROR', message: 'Could not send the Telegram message.' })
  })

  it('maps a rejected token to 502 and a rate limit to Retry-After, never echoing the token (real client, mocked fetch)', async () => {
    const app = createApp({ notifiers: [] })
    const env = { NOTIFY_API_KEY: NOTIFY_KEY } as unknown as Env
    const send = () =>
      app.request(
        PATH,
        {
          method: 'POST',
          body: JSON.stringify({ botToken: BOT, chatId: '1', text: 'x' }),
          headers: { 'content-type': 'application/json', authorization: `Bearer ${NOTIFY_KEY}` }
        },
        env
      )

    vi.stubGlobal('fetch', vi.fn(async () => Response.json({ ok: false, error_code: 401, description: 'Unauthorized' }, { status: 401 })))
    let res = await send()
    expect(res.status).toBe(502)
    expect(await res.text()).not.toContain(BOT)

    vi.stubGlobal('fetch', vi.fn(async () => Response.json({ ok: false, error_code: 429, parameters: { retry_after: 7 } }, { status: 429 })))
    res = await send()
    expect(res.status).toBe(502)
    expect(res.headers.get('retry-after')).toBe('7')
    const body = (await res.json()) as any
    expect(body.error).toEqual({ code: 'TELEGRAM_ERROR', message: 'Could not send the Telegram message.', retryAfterSeconds: 7 })
    expect(JSON.stringify(body)).not.toContain(BOT)
  })
})
