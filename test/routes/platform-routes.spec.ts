import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp } from '../../src/app.ts'
import { ErrorCode, err } from '../../src/common/http/error-code.ts'
import { PLATFORMS, type Platform } from '../../src/common/notify/platform.ts'
import { InMemoryNotificationRepository } from '../../src/common/testing/fakes.ts'
import { selectPlatform } from '../../src/services/notify-targets.ts'

const KEY = 'k'.repeat(32)
const env = { NOTIFY_API_KEY: KEY } as unknown as Env
const build = {
  status: 'success',
  repo: 'acme/app',
  branch: 'main',
  commit: '0123456789abcdef',
  workflow: 'CI',
  runUrl: 'https://github.com/acme/app/actions/runs/1'
}

function setup(failures: Partial<Record<Platform, Error>> = {}, configured: Platform[] = [...PLATFORMS]) {
  const fakes = Object.fromEntries(configured.map((p) => [p, new InMemoryNotificationRepository(failures[p], p)])) as Record<
    Platform,
    InMemoryNotificationRepository
  >
  const app = createApp({ notifiers: Object.values(fakes) })
  const post = (path: string, body: unknown) =>
    app.request(
      path,
      { method: 'POST', body: JSON.stringify(body), headers: { 'content-type': 'application/json', authorization: `Bearer ${KEY}` } },
      env
    )
  return { fakes, post }
}

afterEach(() => vi.restoreAllMocks())

describe.each(PLATFORMS)('POST /notify/%s/build', (p) => {
  const path = `/notify/${p}/build`

  it('sends one message to that platform only, in its markup, and answers { sent, platform }', async () => {
    const { fakes, post } = setup()
    const res = await post(path, build)
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ success: true, data: { sent: true, platform: p }, message: 'OK', timestamp: expect.any(String) })
    for (const other of PLATFORMS) expect(fakes[other].sent).toHaveLength(other === p ? 1 : 0)
    const bold = { telegram: '<b>Build succeeded</b>', slack: '*Build succeeded*', discord: '**Build succeeded**' }[p]
    expect(fakes[p].sent[0]).toContain(bold)
    expect(fakes[p].sentWith).toEqual([{ markup: true }])
  })

  it('ignores a platforms field in the body', async () => {
    const { fakes, post } = setup()
    expect((await post(path, { ...build, platforms: PLATFORMS.filter((x) => x !== p) })).status).toBe(200)
    for (const other of PLATFORMS) expect(fakes[other].sent).toHaveLength(other === p ? 1 : 0)
  })

  it('answers 422 with details for an invalid report and sends nothing', async () => {
    const { fakes, post } = setup()
    const res = await post(path, { status: 'done' })
    expect(res.status).toBe(422)
    expect(((await res.json()) as any).error.details.map((d: any) => d.field).sort()).toEqual([
      'branch', 'commit', 'repo', 'runUrl', 'status', 'workflow'
    ])
    expect(fakes[p].sent).toEqual([])
  })

  it('answers 503 NOT_CONFIGURED when that platform is not configured, without sending to the others', async () => {
    const others = PLATFORMS.filter((x) => x !== p)
    const { fakes, post } = setup({}, others)
    const res = await post(path, build)
    expect(res.status).toBe(503)
    const body = (await res.json()) as any
    expect(body.error).toMatchObject({ code: 'NOT_CONFIGURED', message: `Platform ${p} is not configured.` })
    for (const o of others) expect(fakes[o].sent).toEqual([])
  })

  it('keeps the platform own error and Retry-After when delivery fails', async () => {
    const code = { telegram: ErrorCode.TELEGRAM_ERROR, slack: ErrorCode.SLACK_ERROR, discord: ErrorCode.DISCORD_ERROR }[p]
    const { post } = setup({ [p]: err(502, code, 'x', { retryAfterSeconds: 9 }) })
    const res = await post(path, build)
    expect(res.status).toBe(502)
    expect(res.headers.get('Retry-After')).toBe('9')
    expect(((await res.json()) as any).error.code).toBe(code)
  })
})

describe.each(PLATFORMS)('POST /notify/%s/custom', (p) => {
  const path = `/notify/${p}/custom`

  it('sends plain text as written to that platform only', async () => {
    const { fakes, post } = setup()
    const res = await post(path, { text: 'use <b> & *x*' })
    expect(res.status).toBe(200)
    expect(((await res.json()) as any).data).toEqual({ sent: true, platform: p })
    expect(fakes[p].sent).toEqual(['use <b> & *x*'])
    expect(fakes[p].sentWith).toEqual([{ markup: false }])
    for (const other of PLATFORMS.filter((x) => x !== p)) expect(fakes[other].sent).toEqual([])
  })

  it.each([[{}], [{ text: '' }], [{ text: '   ' }], [{ text: 'x'.repeat(4097) }]])('answers 422 for %j', async (body) => {
    const { fakes, post } = setup()
    const res = await post(path, body)
    expect(res.status).toBe(422)
    expect(((await res.json()) as any).error.details[0].field).toBe('text')
    expect(fakes[p].sent).toEqual([])
  })

  it('ignores platforms and fields that name a destination', async () => {
    const { fakes, post } = setup()
    expect((await post(path, { text: 'hi', platforms: PLATFORMS.filter((x) => x !== p), chatId: '9', webhookUrl: 'https://evil.dev' })).status).toBe(200)
    for (const other of PLATFORMS) expect(fakes[other].sent).toHaveLength(other === p ? 1 : 0)
  })

  it('answers 503 when that platform is not configured', async () => {
    const { post } = setup({}, PLATFORMS.filter((x) => x !== p))
    expect((await post(path, { text: 'hi' })).status).toBe(503)
  })
})

describe('custom format per platform', () => {
  it('Telegram accepts html and sends it as markup', async () => {
    const { fakes, post } = setup()
    expect((await post('/notify/telegram/custom', { text: '<b>x</b>', format: 'html' })).status).toBe(200)
    expect(fakes.telegram.sent).toEqual(['<b>x</b>'])
    expect(fakes.telegram.sentWith).toEqual([{ markup: true }])
  })

  it.each(['slack', 'discord'] as const)('%s has no html format: the field is ignored and the text stays plain', async (p) => {
    const { fakes, post } = setup()
    expect((await post(`/notify/${p}/custom`, { text: '<b>x</b>', format: 'html' })).status).toBe(200)
    expect(fakes[p].sentWith).toEqual([{ markup: false }])
  })
})

describe('the fan-out endpoints are unchanged', () => {
  it('still send to every configured platform', async () => {
    const { fakes, post } = setup()
    const res = await post('/notify', build)
    expect(((await res.json()) as any).data.results).toEqual({ telegram: 'sent', slack: 'sent', discord: 'sent' })
    for (const p of PLATFORMS) expect(fakes[p].sent).toHaveLength(1)
  })

  it('unknown platform paths answer 404', async () => {
    const { post } = setup()
    expect((await post('/notify/whatsapp/build', build)).status).toBe(404)
    expect((await post('/notify/slack', build)).status).toBe(404)
  })
})

describe('selectPlatform', () => {
  it('returns the matching repository, or throws 503 NOT_CONFIGURED', () => {
    const tg = new InMemoryNotificationRepository(undefined, 'telegram')
    expect(selectPlatform([tg], 'telegram')).toBe(tg)
    expect(() => selectPlatform([tg], 'slack')).toThrowError(expect.objectContaining({ status: 503, code: 'NOT_CONFIGURED' }))
  })
})
