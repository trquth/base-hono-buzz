import { afterEach, describe, expect, it, vi } from 'vitest'
import { AppError } from '../../src/common/http/error-code.ts'
import { escapeSlack, isSlackWebhookUrl, sendSlackMessage, SLACK_MAX_LENGTH } from '../../src/lib/slack.ts'

const URL_ = 'https://hooks.slack.com/services/T000/B000/SECRET-PART'

function mockFetch(impl: (url: string, init: RequestInit) => Response | Promise<Response>) {
  const fn = vi.fn(async (url: string | URL | Request, init?: RequestInit) => impl(String(url), init ?? {}))
  vi.stubGlobal('fetch', fn)
  return fn
}
const body = (f: ReturnType<typeof mockFetch>) => JSON.parse(String(f.mock.calls[0]![1]?.body))

async function failure(): Promise<AppError> {
  try {
    await sendSlackMessage(URL_, 'hi')
  } catch (e) {
    return e as AppError
  }
  throw new Error('expected failure')
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('escapeSlack', () => {
  it('escapes &, < and > so links and mentions cannot be written', () => {
    expect(escapeSlack('<!channel> a & <https://x|y>')).toBe('&lt;!channel&gt; a &amp; &lt;https://x|y&gt;')
  })
})

describe('isSlackWebhookUrl', () => {
  it('accepts only an https URL on hooks.slack.com/services', () => {
    expect(isSlackWebhookUrl(URL_)).toBe(true)
    for (const bad of [undefined, '', 'http://hooks.slack.com/services/a', 'https://slack.com/services/a', 'https://hooks.slack.com/x'])
      expect(isSlackWebhookUrl(bad)).toBe(false)
  })
})

describe('sendSlackMessage', () => {
  it('posts { text } to the webhook with the plain text escaped', async () => {
    const f = mockFetch(() => new Response('ok'))
    await sendSlackMessage(URL_, 'a <b> & c')
    expect(f.mock.calls[0]![0]).toBe(URL_)
    expect(f.mock.calls[0]![1]?.method).toBe('POST')
    expect(body(f)).toEqual({ text: 'a &lt;b&gt; &amp; c' })
  })

  it('sends markup as given, never shortened', async () => {
    const f = mockFetch(() => new Response('ok'))
    const text = '*bold* <https://x.dev|link> ' + 'a'.repeat(SLACK_MAX_LENGTH)
    await sendSlackMessage(URL_, text, { markup: true })
    expect(body(f).text).toBe(text)
  })

  it('shortens long plain text', async () => {
    const f = mockFetch(() => new Response('ok'))
    await sendSlackMessage(URL_, 'a'.repeat(SLACK_MAX_LENGTH + 50))
    expect(body(f).text.length).toBe(SLACK_MAX_LENGTH)
    expect(body(f).text.endsWith('…')).toBe(true)
  })

  it.each([
    ['a 400 invalid_payload', () => new Response('invalid_payload', { status: 400 })],
    ['a 404 no_service', () => new Response('no_service', { status: 404 })],
    ['a 500', () => new Response('', { status: 500 })]
  ])('maps %s to 502 SLACK_ERROR', async (_n, make) => {
    mockFetch(make)
    const e = await failure()
    expect(e.status).toBe(502)
    expect(e.code).toBe('SLACK_ERROR')
  })

  it('maps a network failure and a timeout to SLACK_ERROR without the URL', async () => {
    for (const name of ['TypeError', 'TimeoutError']) {
      mockFetch(() => {
        throw Object.assign(new Error(`failed ${URL_}`), { name })
      })
      const e = await failure()
      expect(e.code).toBe('SLACK_ERROR')
      expect(JSON.stringify({ m: e.message, x: e.extra, c: e.cause })).not.toContain('SECRET-PART')
    }
  })
})
