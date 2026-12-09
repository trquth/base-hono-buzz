import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp } from '../../src/app.ts'
import { ErrorCode, err } from '../../src/common/http/error-code.ts'
import { InMemoryNotificationRepository } from '../../src/common/testing/fakes.ts'
import type { Platform } from '../../src/common/notify/platform.ts'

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

function setup(failures: Partial<Record<Platform, Error>> = {}, configured: Platform[] = ['telegram', 'slack', 'discord']) {
  const fakes = Object.fromEntries(configured.map((p) => [p, new InMemoryNotificationRepository(failures[p], p)])) as Record<
    Platform,
    InMemoryNotificationRepository
  >
  const app = createApp({ notifiers: Object.values(fakes) })
  const post = (path: string, body: unknown, auth: string | null = `Bearer ${KEY}`) =>
    app.request(
      path,
      {
        method: 'POST',
        body: JSON.stringify(body),
        headers: { 'content-type': 'application/json', ...(auth ? { authorization: auth } : {}) }
      },
      env
    )
  return { fakes, post }
}

afterEach(() => vi.restoreAllMocks())

describe.each([
  ['/notify', build],
  ['/notify/custom', { text: 'hello' }]
])('platform selection on POST %s', (path, base) => {
  it('sends to every configured platform by default and reports each', async () => {
    const { fakes, post } = setup()
    const res = await post(path, base)
    expect(res.status).toBe(200)
    expect(((await res.json()) as any).data).toEqual({
      sent: true,
      results: { telegram: 'sent', slack: 'sent', discord: 'sent' }
    })
    for (const f of Object.values(fakes)) expect(f.sent).toHaveLength(1)
  })

  it('sends only to the named platforms', async () => {
    const { fakes, post } = setup()
    const res = await post(path, { ...base, platforms: ['slack', 'slack'] })
    expect(((await res.json()) as any).data.results).toEqual({ slack: 'sent' })
    expect(fakes.slack.sent).toHaveLength(1)
    expect(fakes.telegram.sent).toEqual([])
    expect(fakes.discord.sent).toEqual([])
  })

  it('answers 422 for a platform that is not configured, and sends nothing', async () => {
    const { fakes, post } = setup({}, ['telegram'])
    const res = await post(path, { ...base, platforms: ['telegram', 'discord'] })
    expect(res.status).toBe(422)
    expect(((await res.json()) as any).error.details).toEqual([
      { field: 'platforms', issue: 'Platform "discord" is not configured.' }
    ])
    expect(fakes.telegram.sent).toEqual([])
  })

  it.each([[[]], [['whatsapp']], [['telegram', 'slack', 'discord', 'telegram']], ['slack']])(
    'answers 422 for the invalid platforms value %j',
    async (platforms) => {
      const { post } = setup()
      const res = await post(path, { ...base, platforms })
      expect(res.status).toBe(422)
      expect(((await res.json()) as any).error.details.every((d: any) => d.field.startsWith('platforms'))).toBe(true)
    }
  )

  it('answers 503 NOT_CONFIGURED when no platform is configured', async () => {
    const { post } = setup({}, [])
    const res = await post(path, base)
    expect(res.status).toBe(503)
    expect(((await res.json()) as any).error.code).toBe('NOT_CONFIGURED')
  })

  it('answers 200 with per-platform results when only some fail', async () => {
    const { fakes, post } = setup({ slack: err(502, ErrorCode.SLACK_ERROR, 'x') })
    const res = await post(path, base)
    expect(res.status).toBe(200)
    expect(((await res.json()) as any).data.results).toEqual({ telegram: 'sent', slack: 'failed', discord: 'sent' })
    expect(fakes.discord.sent).toHaveLength(1)
  })

  it('answers 502 NOTIFICATION_ERROR listing each code when all of several fail', async () => {
    const { post } = setup({
      telegram: err(502, ErrorCode.TELEGRAM_ERROR, 'x'),
      slack: err(502, ErrorCode.SLACK_ERROR, 'x'),
      discord: err(502, ErrorCode.DISCORD_ERROR, 'x')
    })
    const res = await post(path, base)
    expect(res.status).toBe(502)
    const body = (await res.json()) as any
    expect(body.error.code).toBe('NOTIFICATION_ERROR')
    expect(body.error.platforms).toEqual([
      { platform: 'telegram', code: 'TELEGRAM_ERROR' },
      { platform: 'slack', code: 'SLACK_ERROR' },
      { platform: 'discord', code: 'DISCORD_ERROR' }
    ])
  })

  it('keeps the own error and Retry-After when the single target fails', async () => {
    const { post } = setup({ discord: err(502, ErrorCode.DISCORD_ERROR, 'x', { retryAfterSeconds: 7 }) })
    const res = await post(path, { ...base, platforms: ['discord'] })
    expect(res.status).toBe(502)
    expect(res.headers.get('Retry-After')).toBe('7')
    expect(((await res.json()) as any).error.code).toBe('DISCORD_ERROR')
  })

  it('answers 401 before looking at platforms', async () => {
    const { fakes, post } = setup()
    expect((await post(path, { ...base, platforms: ['nope'] }, null)).status).toBe(401)
    expect(fakes.telegram.sent).toEqual([])
  })
})

describe('build messages per platform', () => {
  it('writes each platform in its own markup', async () => {
    const { fakes, post } = setup()
    await post('/notify', build)
    expect(fakes.telegram.sent[0]).toContain('<b>Build succeeded</b>')
    expect(fakes.slack.sent[0]).toContain('*Build succeeded*')
    expect(fakes.discord.sent[0]).toContain('**Build succeeded**')
    for (const f of Object.values(fakes)) expect(f.sentWith).toEqual([{ markup: true }])
  })
})

describe('custom content per platform', () => {
  it('sends plain text as written to every platform', async () => {
    const { fakes, post } = setup()
    await post('/notify/custom', { text: 'use <b> & *x*' })
    for (const f of Object.values(fakes)) {
      expect(f.sent).toEqual(['use <b> & *x*'])
      expect(f.sentWith).toEqual([{ markup: false }])
    }
  })

  it('answers 422 for html when a non-Telegram platform is targeted, and sends nothing', async () => {
    const { fakes, post } = setup()
    const res = await post('/notify/custom', { text: '<b>x</b>', format: 'html' })
    expect(res.status).toBe(422)
    const body = (await res.json()) as any
    expect(body.error.details).toEqual([{ field: 'format', issue: expect.stringContaining('only supported on telegram') }])
    for (const f of Object.values(fakes)) expect(f.sent).toEqual([])
  })

  it('allows html when only Telegram is targeted', async () => {
    const { fakes, post } = setup()
    const res = await post('/notify/custom', { text: '<b>x</b>', format: 'html', platforms: ['telegram'] })
    expect(res.status).toBe(200)
    expect(fakes.telegram.sent).toEqual(['<b>x</b>'])
    expect(fakes.telegram.sentWith).toEqual([{ markup: true }])
  })
})

describe('secrets', () => {
  it('never leaks webhook URLs, tokens or the API key in responses or logs', async () => {
    const spies = (['log', 'info', 'warn', 'error'] as const).map((m) => vi.spyOn(console, m).mockImplementation(() => {}))
    const secrets = ['https://hooks.slack.com/services/T/B/SECRET', 'https://discord.com/api/webhooks/1/SECRET', KEY]
    const outputs: string[] = []
    for (const s of [setup(), setup({ slack: err(502, ErrorCode.SLACK_ERROR, 'Could not send the Slack message.') })]) {
      outputs.push(await (await s.post('/notify', build)).text(), await (await s.post('/notify', {}, 'Bearer x')).text())
    }
    const logged = JSON.stringify(spies.flatMap((s) => s.mock.calls))
    for (const secret of secrets) {
      expect(outputs.join('')).not.toContain(secret)
      expect(logged).not.toContain(secret)
    }
  })
})
