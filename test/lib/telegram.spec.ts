import { afterEach, describe, expect, it, vi } from 'vitest'
import { AppError } from '../../src/common/http/error-code.ts'
import { escapeHtml, escapeHtmlAttribute, sendMessage, sendTelegramMessage, truncate } from '../../src/lib/telegram.ts'

const creds = { botToken: '123456:SECRET-TOKEN', chatId: '-1001' }

function mockFetch(impl: (url: string, init: RequestInit) => Promise<Response> | Response) {
  const fn = vi.fn(async (url: string | URL | Request, init?: RequestInit) => impl(String(url), init ?? {}))
  vi.stubGlobal('fetch', fn)
  return fn
}

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })

async function failure(text = 'hi'): Promise<AppError> {
  try {
    await sendMessage(creds, text)
  } catch (e) {
    return e as AppError
  }
  throw new Error('expected sendMessage to fail')
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('escapeHtml', () => {
  it('escapes &, < and >', () => {
    expect(escapeHtml('fix <b>&</b> bug')).toBe('fix &lt;b&gt;&amp;&lt;/b&gt; bug')
  })
})

describe('escapeHtmlAttribute', () => {
  it('also escapes double quotes', () => {
    expect(escapeHtmlAttribute('a"b&c<d>')).toBe('a&quot;b&amp;c&lt;d&gt;')
  })
})

describe('truncate', () => {
  it('leaves text of exactly 4096 units untouched', () => {
    const t = 'a'.repeat(4096)
    expect(truncate(t)).toBe(t)
  })

  it('shortens 5000 characters to 4096 ending with an ellipsis', () => {
    const out = truncate('a'.repeat(5000))
    expect(out).toHaveLength(4096)
    expect(out.endsWith('…')).toBe(true)
  })

  it('never splits a surrogate pair', () => {
    for (const prefix of ['', 'a']) {
      const out = truncate(prefix + '😀'.repeat(3000))
      expect(out.length).toBeLessThanOrEqual(4096)
      expect(out.endsWith('…')).toBe(true)
      const body = out.slice(0, -1)
      expect(body.endsWith('😀')).toBe(true)
      expect(body.length % 2).toBe(prefix.length)
    }
  })
})

describe('sendMessage', () => {
  it('sends one request to the configured bot and chat', async () => {
    const f = mockFetch(() => json({ ok: true }))
    await sendMessage(creds, 'Build passed')
    expect(f).toHaveBeenCalledTimes(1)
    const [url, init] = f.mock.calls[0]!
    expect(String(url)).toBe('https://api.telegram.org/bot123456:SECRET-TOKEN/sendMessage')
    expect(JSON.parse(String(init?.body))).toEqual({
      chat_id: '-1001',
      text: 'Build passed',
      parse_mode: 'HTML',
      disable_web_page_preview: true
    })
  })

  it('escapes markup characters and uses HTML parse mode', async () => {
    const f = mockFetch(() => json({ ok: true }))
    await sendMessage(creds, 'fix <b>&</b> bug')
    const sent = JSON.parse(String(f.mock.calls[0]![1]?.body))
    expect(sent.text).toBe('fix &lt;b&gt;&amp;&lt;/b&gt; bug')
    expect(sent.parse_mode).toBe('HTML')
  })

  it('sends caller-built HTML exactly as given, with parse mode HTML', async () => {
    const f = mockFetch(() => json({ ok: true }))
    await sendMessage(creds, '<b>Build failed</b> &amp; more', { markup: true })
    const sent = JSON.parse(String(f.mock.calls[0]![1]?.body))
    expect(sent.text).toBe('<b>Build failed</b> &amp; more')
    expect(sent.parse_mode).toBe('HTML')
  })

  it('never truncates HTML mode', async () => {
    const f = mockFetch(() => json({ ok: true }))
    const html = '<b>' + 'a'.repeat(4000) + '</b>'
    await sendMessage(creds, html, { markup: true })
    expect(JSON.parse(String(f.mock.calls[0]![1]?.body)).text).toBe(html)
  })

  it('turns link previews off for plain and HTML messages', async () => {
    const f = mockFetch(() => json({ ok: true }))
    await sendMessage(creds, 'plain')
    await sendMessage(creds, '<b>x</b>', { markup: true })
    for (const call of f.mock.calls) expect(JSON.parse(String(call[1]?.body)).disable_web_page_preview).toBe(true)
  })

  it('truncates a long message to at most 4096 characters', async () => {
    const f = mockFetch(() => json({ ok: true }))
    await sendMessage(creds, 'a'.repeat(5000))
    const sent = JSON.parse(String(f.mock.calls[0]![1]?.body))
    expect(sent.text.length).toBeLessThanOrEqual(4096)
    expect(sent.text.endsWith('…')).toBe(true)
  })

  it('does not add an ellipsis to a short message', async () => {
    const f = mockFetch(() => json({ ok: true }))
    await sendMessage(creds, 'a'.repeat(4096))
    expect(JSON.parse(String(f.mock.calls[0]![1]?.body)).text).toBe('a'.repeat(4096))
  })

  it('never ends an escaped long message with a partial entity', async () => {
    const f = mockFetch(() => json({ ok: true }))
    await sendMessage(creds, '<'.repeat(5000))
    const text: string = JSON.parse(String(f.mock.calls[0]![1]?.body)).text
    expect(text.endsWith('…')).toBe(true)
    expect(text.slice(0, -1).replace(/&lt;/g, '')).toBe('')
  })

  it('fails with 502 TELEGRAM_ERROR when Telegram rejects the request', async () => {
    mockFetch(() => json({ ok: false, error_code: 400, description: 'Bad Request: chat not found' }, 400))
    const e = await failure()
    expect(e.status).toBe(502)
    expect(e.code).toBe('TELEGRAM_ERROR')
    expect(e.message).toBe('Could not send the Telegram message.')
    expect(e.extra).toEqual({})
  })

  it('carries retryAfterSeconds on a 429', async () => {
    mockFetch(() => json({ ok: false, error_code: 429, parameters: { retry_after: 30 } }, 429))
    const e = await failure()
    expect(e.status).toBe(502)
    expect(e.code).toBe('TELEGRAM_ERROR')
    expect(e.extra).toEqual({ retryAfterSeconds: 30 })
  })

  it('fails the same way when fetch throws', async () => {
    mockFetch(() => {
      throw new TypeError(`fetch failed for https://api.telegram.org/bot${creds.botToken}/sendMessage`)
    })
    const e = await failure()
    expect(e.code).toBe('TELEGRAM_ERROR')
    expect(e.message).toBe('Could not send the Telegram message.')
  })

  it('fails the same way on a timeout', async () => {
    mockFetch(() => {
      throw new DOMException('timed out', 'TimeoutError')
    })
    expect((await failure()).code).toBe('TELEGRAM_ERROR')
  })

  it('fails the same way when the response is not JSON', async () => {
    mockFetch(() => new Response('<html>bad gateway</html>', { status: 502 }))
    const e = await failure()
    expect(e.status).toBe(502)
    expect(e.code).toBe('TELEGRAM_ERROR')
  })

  it('never leaks the bot token', async () => {
    const spies = (['log', 'info', 'warn', 'error', 'debug'] as const).map((m) => vi.spyOn(console, m))
    const cases: Array<() => Promise<Response> | Response> = [
      () => json({ ok: false, error_code: 401, description: `Unauthorized ${creds.botToken}` }, 401),
      () => {
        throw new TypeError(`failed ${creds.botToken}`)
      },
      () => new Response('nope')
    ]
    for (const c of cases) {
      mockFetch(c)
      const e = await failure()
      const dump = JSON.stringify({ m: e.message, x: e.extra, c: e.cause, s: String(e) })
      expect(dump).not.toContain('SECRET-TOKEN')
      expect(e.cause).toBeUndefined()
    }
    for (const s of spies) expect(JSON.stringify(s.mock.calls)).not.toContain('SECRET-TOKEN')
  })
})

describe('sendTelegramMessage', () => {
  const sentBody = (f: ReturnType<typeof mockFetch>, i = 0) => JSON.parse(String(f.mock.calls[i]![1]?.body))
  const okWithId = (id = 42) => json({ ok: true, result: { message_id: id } })

  it('sends an HTML text message as given, previews off, and returns the message id', async () => {
    const f = mockFetch(() => okWithId(42))
    await expect(sendTelegramMessage(creds, { text: '<b>Gold</b>', parseMode: 'HTML' })).resolves.toEqual({ messageId: 42 })
    expect(String(f.mock.calls[0]![0])).toBe('https://api.telegram.org/bot123456:SECRET-TOKEN/sendMessage')
    expect(sentBody(f)).toEqual({ chat_id: '-1001', text: '<b>Gold</b>', parse_mode: 'HTML', disable_web_page_preview: true })
  })

  it('sends MarkdownV2 as given', async () => {
    const f = mockFetch(() => okWithId())
    await sendTelegramMessage(creds, { text: '*APPLE* \\- _x_', parseMode: 'MarkdownV2' })
    expect(sentBody(f)).toMatchObject({ text: '*APPLE* \\- _x_', parse_mode: 'MarkdownV2' })
  })

  it('escapes plain text and sends it as HTML, so it shows as written', async () => {
    const f = mockFetch(() => okWithId())
    await sendTelegramMessage(creds, { text: 'a < b & c', parseMode: 'plain' })
    expect(sentBody(f)).toMatchObject({ text: 'a &lt; b &amp; c', parse_mode: 'HTML' })
  })

  it('sends a photo with the text as its caption', async () => {
    const f = mockFetch(() => okWithId(7))
    const out = await sendTelegramMessage(creds, { text: '*APPLE*', parseMode: 'MarkdownV2', photoUrl: 'https://x.test/a.png' })
    expect(out).toEqual({ messageId: 7 })
    expect(String(f.mock.calls[0]![0])).toBe('https://api.telegram.org/bot123456:SECRET-TOKEN/sendPhoto')
    expect(sentBody(f)).toEqual({ chat_id: '-1001', photo: 'https://x.test/a.png', caption: '*APPLE*', parse_mode: 'MarkdownV2' })
  })

  it('maps buttons to an inline keyboard, rows and order kept', async () => {
    const f = mockFetch(() => okWithId())
    await sendTelegramMessage(creds, {
      text: 'x',
      parseMode: 'HTML',
      buttons: [
        [
          { text: '♥️ Remember', callbackData: 'remember' },
          { text: 'Next', callbackData: 'next_word' }
        ],
        [{ text: 'Open', url: 'https://x.test' }]
      ]
    })
    expect(sentBody(f).reply_markup).toEqual({
      inline_keyboard: [
        [
          { text: '♥️ Remember', callback_data: 'remember' },
          { text: 'Next', callback_data: 'next_word' }
        ],
        [{ text: 'Open', url: 'https://x.test' }]
      ]
    })
  })

  it('adds no reply_markup without buttons', async () => {
    const f = mockFetch(() => okWithId())
    await sendTelegramMessage(creds, { text: 'x', parseMode: 'HTML', buttons: [] })
    expect(sentBody(f).reply_markup).toBeUndefined()
  })

  it('fails with 502 TELEGRAM_ERROR and retryAfterSeconds on a 429', async () => {
    mockFetch(() => json({ ok: false, error_code: 429, parameters: { retry_after: 7 } }, 429))
    const e = (await sendTelegramMessage(creds, { text: 'x', parseMode: 'HTML' }).catch((x) => x)) as AppError
    expect(e).toBeInstanceOf(AppError)
    expect(e.status).toBe(502)
    expect(e.code).toBe('TELEGRAM_ERROR')
    expect(e.extra).toEqual({ retryAfterSeconds: 7 })
  })

  it('fails with 502 TELEGRAM_ERROR when the answer has no message id', async () => {
    mockFetch(() => json({ ok: true }))
    const e = (await sendTelegramMessage(creds, { text: 'x', parseMode: 'HTML' }).catch((x) => x)) as AppError
    expect(e.code).toBe('TELEGRAM_ERROR')
  })

  it('never puts the token, chat id or text in the error', async () => {
    mockFetch(() => json({ ok: false, error_code: 400, description: `bad ${creds.botToken} ${creds.chatId} secret-text` }, 400))
    const e = (await sendTelegramMessage(creds, { text: 'secret-text', parseMode: 'HTML' }).catch((x) => x)) as AppError
    const dump = JSON.stringify({ m: e.message, x: e.extra, s: String(e) })
    for (const secret of ['SECRET-TOKEN', '-1001', 'secret-text']) expect(dump).not.toContain(secret)
  })
})
