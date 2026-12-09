import { afterEach, describe, expect, it, vi } from 'vitest'
import { AppError } from '../../src/common/http/error-code.ts'
import {
  DISCORD_MAX_LENGTH,
  escapeDiscord,
  isDiscordWebhookUrl,
  sendDiscordMessage
} from '../../src/lib/discord.ts'

const URL_ = 'https://discord.com/api/webhooks/123/SECRET-PART'

function mockFetch(impl: (url: string, init: RequestInit) => Response | Promise<Response>) {
  const fn = vi.fn(async (url: string | URL | Request, init?: RequestInit) => impl(String(url), init ?? {}))
  vi.stubGlobal('fetch', fn)
  return fn
}
const body = (f: ReturnType<typeof mockFetch>) => JSON.parse(String(f.mock.calls[0]![1]?.body))

async function failure(): Promise<AppError> {
  try {
    await sendDiscordMessage(URL_, 'hi')
  } catch (e) {
    return e as AppError
  }
  throw new Error('expected failure')
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('escapeDiscord', () => {
  it('backslash-escapes Markdown so text is shown as written', () => {
    expect(escapeDiscord('*b* _i_ ~s~ `c` ||x|| > q # h [l](u) \\')).toBe(
      '\\*b\\* \\_i\\_ \\~s\\~ \\`c\\` \\|\\|x\\|\\| \\> q \\# h \\[l\\]\\(u\\) \\\\'
    )
  })
})

describe('isDiscordWebhookUrl', () => {
  it('accepts only https discord.com or discordapp.com /api/webhooks URLs', () => {
    expect(isDiscordWebhookUrl(URL_)).toBe(true)
    expect(isDiscordWebhookUrl('https://discordapp.com/api/webhooks/1/x')).toBe(true)
    for (const bad of [undefined, '', 'http://discord.com/api/webhooks/1/x', 'https://evil.example/api/webhooks/1/x', 'https://discord.com/x'])
      expect(isDiscordWebhookUrl(bad)).toBe(false)
  })
})

describe('sendDiscordMessage', () => {
  it('posts content with every mention disabled, plain text escaped', async () => {
    const f = mockFetch(() => new Response(null, { status: 204 }))
    await sendDiscordMessage(URL_, '@everyone *hi*')
    expect(f.mock.calls[0]![0]).toBe(URL_)
    expect(body(f)).toEqual({ content: '@everyone \\*hi\\*', allowed_mentions: { parse: [] } })
  })

  it('sends markup as given, with mentions still disabled', async () => {
    const f = mockFetch(() => new Response(null, { status: 204 }))
    await sendDiscordMessage(URL_, '**Build** @everyone', { markup: true })
    expect(body(f)).toEqual({ content: '**Build** @everyone', allowed_mentions: { parse: [] } })
  })

  it('shortens long plain text to 2000 characters', async () => {
    const f = mockFetch(() => new Response(null, { status: 204 }))
    await sendDiscordMessage(URL_, 'a'.repeat(5000))
    expect(body(f).content.length).toBe(DISCORD_MAX_LENGTH)
    expect(body(f).content.endsWith('…')).toBe(true)
  })

  it('maps a 429 to DISCORD_ERROR with retryAfterSeconds rounded up', async () => {
    mockFetch(() => new Response(JSON.stringify({ retry_after: 1.5 }), { status: 429 }))
    const e = await failure()
    expect(e.status).toBe(502)
    expect(e.code).toBe('DISCORD_ERROR')
    expect(e.extra).toEqual({ retryAfterSeconds: 2 })
  })

  it.each([
    ['a 400', () => new Response(JSON.stringify({ message: 'Invalid' }), { status: 400 })],
    ['a 404', () => new Response('Unknown Webhook', { status: 404 })],
    ['a 500 with no body', () => new Response(null, { status: 500 })]
  ])('maps %s to 502 DISCORD_ERROR without extra fields', async (_n, make) => {
    mockFetch(make)
    const e = await failure()
    expect(e.code).toBe('DISCORD_ERROR')
    expect(e.extra).toEqual({})
  })

  it('maps a network failure and a timeout without leaking the URL', async () => {
    for (const name of ['TypeError', 'TimeoutError']) {
      mockFetch(() => {
        throw Object.assign(new Error(`failed ${URL_}`), { name })
      })
      const e = await failure()
      expect(e.code).toBe('DISCORD_ERROR')
      expect(JSON.stringify({ m: e.message, x: e.extra, c: e.cause })).not.toContain('SECRET-PART')
    }
  })
})
