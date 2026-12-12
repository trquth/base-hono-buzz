import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp } from '../../src/app.ts'
import { ErrorCode, err } from '../../src/common/http/error-code.ts'
import { InMemoryMessageRepository } from '../../src/common/testing/fakes.ts'
import type { TelegramCredentials } from '../../src/lib/telegram.ts'

const KEY = 'k'.repeat(32)
const BOT = '123456789:AAbbccddeeffgghhiijjkkllmmnnoo'
const OWNER_CHAT = '-100777'
const PATH = '/notify/telegram/me'

function setup(opts: { failWith?: Error; chatId?: string | undefined } = {}) {
  const messengers: InMemoryMessageRepository[] = []
  const app = createApp({
    notifiers: [],
    messenger: (credentials: TelegramCredentials) => {
      const m = new InMemoryMessageRepository(credentials, opts.failWith)
      messengers.push(m)
      return m
    }
  })
  const chatId = 'chatId' in opts ? opts.chatId : OWNER_CHAT
  const env = { NOTIFY_API_KEY: KEY, ...(chatId !== undefined ? { TELEGRAM_CHAT_ID: chatId } : {}) } as unknown as Env
  const post = (body: unknown, auth: string | null = `Bearer ${KEY}`) =>
    app.request(
      PATH,
      {
        method: 'POST',
        body: typeof body === 'string' ? body : JSON.stringify(body),
        headers: { 'content-type': 'application/json', ...(auth ? { authorization: auth } : {}) }
      },
      env
    )
  return { post, sent: () => messengers.flatMap((m) => m.sent) }
}

const errorOf = async (res: Response) => ((await res.json()) as any).error

afterEach(() => vi.restoreAllMocks())

describe('POST /notify/telegram/me', () => {
  it("sends with the caller's bot to the server's chat and answers { sent, messageId }", async () => {
    const { post, sent } = setup()
    const res = await post({ botToken: BOT, text: '<b>Deploy</b> done' })
    expect(res.status).toBe(200)
    expect(((await res.json()) as any).data).toEqual({ sent: true, messageId: 1 })
    expect(sent()).toEqual([
      { credentials: { botToken: BOT, chatId: OWNER_CHAT }, message: { text: '<b>Deploy</b> done', parseMode: 'HTML' } }
    ])
  })

  it('sends MarkdownV2 and plain as asked', async () => {
    const { post, sent } = setup()
    await post({ botToken: BOT, text: '*hi*', parseMode: 'MarkdownV2' })
    await post({ botToken: BOT, text: 'a <b> c', parseMode: 'plain' })
    expect(sent().map((s) => s.message)).toEqual([
      { text: '*hi*', parseMode: 'MarkdownV2' },
      { text: 'a <b> c', parseMode: 'plain' }
    ])
  })

  it('sends a photo with a caption and inline buttons', async () => {
    const { post, sent } = setup()
    const buttons = [[{ text: 'Yes', callbackData: 'y' }, { text: 'Docs', url: 'https://e.com/d' }]]
    const res = await post({ botToken: BOT, text: 'Caption', photoUrl: 'https://e.com/a.png', buttons })
    expect(res.status).toBe(200)
    expect(sent()[0]!.message).toEqual({
      text: 'Caption',
      parseMode: 'HTML',
      photoUrl: 'https://e.com/a.png',
      buttons: [[{ text: 'Yes', callbackData: 'y' }, { text: 'Docs', url: 'https://e.com/d' }]]
    })
    expect(sent()[0]!.credentials.chatId).toBe(OWNER_CHAT)
  })

  it.each([
    ['caption over 1024', { text: 'x'.repeat(1025), photoUrl: 'https://e.com/a.png' }, 'text'],
    ['button with neither callbackData nor url', { text: 'x', buttons: [[{ text: 'A' }]] }, 'buttons.0.0.callbackData'],
    ['http photo', { text: 'x', photoUrl: 'http://e.com/a.png' }, 'photoUrl']
  ])('answers 422 for %s', async (_n, body, field) => {
    const { post, sent } = setup()
    const res = await post({ botToken: BOT, ...body })
    expect(res.status).toBe(422)
    expect((await errorOf(res)).details.map((d: any) => d.field)).toContain(field)
    expect(sent()).toEqual([])
  })

  it('ignores a chat id or platforms in the body', async () => {
    const { post, sent } = setup()
    expect((await post({ botToken: BOT, text: 'hi', chatId: '999', platforms: ['slack'] })).status).toBe(200)
    expect(sent()[0]!.credentials.chatId).toBe(OWNER_CHAT)
  })

  it.each([
    ['no header', null],
    ['wrong key', 'Bearer wrong']
  ])('answers 401 for %s, even with an invalid body, and sends nothing', async (_n, auth) => {
    const { post, sent } = setup()
    for (const body of [{ botToken: BOT, text: 'hi' }, {}]) {
      const res = await post(body, auth)
      expect(res.status).toBe(401)
      expect((await errorOf(res)).code).toBe('UNAUTHORIZED')
    }
    expect(sent()).toEqual([])
  })

  it.each([
    ['missing token', { text: 'hi' }, 'botToken'],
    ['malformed token', { botToken: 'nope', text: 'hi' }, 'botToken'],
    ['missing text', { botToken: BOT }, 'text'],
    ['whitespace text', { botToken: BOT, text: '  ' }, 'text']
  ])('answers 422 for %s and sends nothing', async (_n, body, field) => {
    const { post, sent } = setup()
    const res = await post(body)
    expect(res.status).toBe(422)
    const e = await errorOf(res)
    expect(e.code).toBe('VALIDATION_ERROR')
    expect(e.details.map((d: any) => d.field)).toContain(field)
    expect(sent()).toEqual([])
  })

  it('answers 503 NOT_CONFIGURED when the server has no chat id', async () => {
    for (const chatId of [undefined, '']) {
      const { post, sent } = setup({ chatId })
      const res = await post({ botToken: BOT, text: 'hi' })
      expect(res.status).toBe(503)
      expect((await errorOf(res)).code).toBe('NOT_CONFIGURED')
      expect(sent()).toEqual([])
    }
  })

  it('passes a Telegram failure through as 502 TELEGRAM_ERROR', async () => {
    const { post } = setup({ failWith: err(502, ErrorCode.TELEGRAM_ERROR, 'Could not send the Telegram message.') })
    const res = await post({ botToken: BOT, text: 'hi' })
    expect(res.status).toBe(502)
    expect((await errorOf(res)).code).toBe('TELEGRAM_ERROR')
  })

  it('never leaks the bot token, chat id or API key in responses or console output', async () => {
    const spies = (['log', 'info', 'warn', 'error'] as const).map((m) => vi.spyOn(console, m).mockImplementation(() => {}))
    const outputs: string[] = []
    const failing = err(502, ErrorCode.TELEGRAM_ERROR, 'Could not send the Telegram message.')
    for (const s of [setup(), setup({ failWith: failing }), setup({ chatId: undefined })]) {
      for (const [body, auth] of [
        [{ botToken: BOT, text: 'hi' }, undefined],
        [{ botToken: BOT }, undefined],
        [{ botToken: BOT, text: 'hi' }, 'Bearer wrong']
      ] as const) {
        outputs.push(await (await s.post(body, auth)).text())
      }
    }
    const logged = JSON.stringify(spies.flatMap((s) => s.mock.calls))
    for (const secret of [BOT, OWNER_CHAT, KEY]) {
      expect(outputs.join('')).not.toContain(secret)
      expect(logged).not.toContain(secret)
    }
  })
})
