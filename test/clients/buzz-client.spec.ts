import { describe, expect, it } from 'vitest'
import { BuzzError, createBuzzClient } from '../../clients/buzz-client.ts'
import { createApp } from '../../src/app.ts'
import { ErrorCode, err } from '../../src/common/http/error-code.ts'
import { InMemoryMessageRepository } from '../../src/common/testing/fakes.ts'
import type { TelegramCredentials } from '../../src/lib/telegram.ts'

const KEY = 'c'.repeat(43)
const BOT = '123456789:AAbbccddeeffgghhiijjkkllmmnnoo'
const OTHER_BOT = '987654321:ZZyyxxwwvvuuttssrrqqppoonnmm'
const env = { NOTIFY_API_KEY: KEY } as unknown as Env

/** A client whose fetch is the real app (createApp + app.request), with an in-memory Telegram. */
function setup(failWith?: Error, apiKey = KEY) {
  const sent: InMemoryMessageRepository[] = []
  const app = createApp({
    notifiers: [],
    messenger: (credentials: TelegramCredentials) => {
      const m = new InMemoryMessageRepository(credentials, failWith)
      sent.push(m)
      return m
    }
  })
  const client = createBuzzClient({
    baseUrl: 'https://buzz.test/',
    apiKey,
    botToken: BOT,
    fetch: async (url, init) => app.request(url, init, env)
  })
  return { client, sent: () => sent.flatMap((m) => m.sent) }
}

const caught = async (p: Promise<unknown>) => {
  try {
    await p
  } catch (e) {
    return e as BuzzError
  }
  throw new Error('expected a BuzzError')
}

describe('createBuzzClient', () => {
  it('sends through POST /notify/telegram/messages with its bot and resolves to the message id', async () => {
    const { client, sent } = setup()
    const buttons = [[{ text: 'Details', callbackData: 'details' }]]
    await expect(client.sendTelegramMessage({ chatId: -2, text: '<b>Hi</b>', buttons })).resolves.toEqual({ messageId: 1 })
    expect(sent()).toEqual([{ credentials: { botToken: BOT, chatId: '-2' }, message: { text: '<b>Hi</b>', parseMode: 'HTML', buttons } }])
  })

  it('lets one message use another bot', async () => {
    const { client, sent } = setup()
    await client.sendTelegramMessage({ chatId: '5', text: 'x', botToken: OTHER_BOT })
    expect(sent()[0]!.credentials.botToken).toBe(OTHER_BOT)
  })

  it('throws BuzzError with status, code and retryAfterSeconds when Telegram is rate limited', async () => {
    const { client } = setup(err(502, ErrorCode.TELEGRAM_ERROR, 'Could not send the Telegram message.', { retryAfterSeconds: 7 }))
    const e = await caught(client.sendTelegramMessage({ chatId: '1', text: 'x' }))
    expect(e).toBeInstanceOf(BuzzError)
    expect(e).toMatchObject({ status: 502, code: 'TELEGRAM_ERROR', retryAfterSeconds: 7, message: 'Could not send the Telegram message.' })
  })

  it('throws UNAUTHORIZED for a wrong key and VALIDATION_ERROR for a bad body', async () => {
    expect(await caught(setup(undefined, 'w'.repeat(43)).client.sendTelegramMessage({ chatId: '1', text: 'x' }))).toMatchObject({
      status: 401,
      code: 'UNAUTHORIZED'
    })
    expect(await caught(setup().client.sendTelegramMessage({ chatId: '1', text: '' }))).toMatchObject({ status: 422, code: 'VALIDATION_ERROR' })
    expect(await caught(setup().client.sendTelegramMessage({ chatId: 'nope', text: 'x' }))).toMatchObject({ status: 422, code: 'VALIDATION_ERROR' })
  })

  it('throws NETWORK_ERROR without the key or token when fetch fails or the answer is not JSON', async () => {
    for (const fetch of [
      async () => {
        throw new TypeError(`failed Bearer ${KEY} ${BOT}`)
      },
      async () => new Response('<html>bad gateway</html>', { status: 502 })
    ]) {
      const client = createBuzzClient({ baseUrl: 'https://buzz.test', apiKey: KEY, botToken: BOT, fetch })
      const e = await caught(client.sendTelegramMessage({ chatId: '1', text: 'x' }))
      expect(e).toMatchObject({ code: 'NETWORK_ERROR' })
      const raw = JSON.stringify({ m: e.message, s: String(e), c: e.cause })
      expect(raw).not.toContain(KEY)
      expect(raw).not.toContain(BOT)
    }
  })

  it('never puts the key or the bot token in an error message, even if the server echoed them', async () => {
    const client = createBuzzClient({
      baseUrl: 'https://buzz.test',
      apiKey: KEY,
      botToken: BOT,
      fetch: async () => Response.json({ success: false, error: { code: 'X', message: `bad ${KEY} ${BOT}` } }, { status: 400 })
    })
    const e = await caught(client.sendTelegramMessage({ chatId: '1', text: 'x' }))
    expect(e.message).toBe('bad *** ***')
  })
})
