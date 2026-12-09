import { describe, expect, it } from 'vitest'
import { AppError, ErrorCode, err } from '../../src/common/http/error-code.ts'
import { InMemoryNotificationRepository } from '../../src/common/testing/fakes.ts'
import type { NotificationRepository } from '../../src/repositories/notification.repository.ts'
import { deliver, selectTargets } from '../../src/services/notify-targets.ts'

const tg = (e?: Error) => new InMemoryNotificationRepository(e, 'telegram')
const sl = (e?: Error) => new InMemoryNotificationRepository(e, 'slack')
const dc = (e?: Error) => new InMemoryNotificationRepository(e, 'discord')
const thrown = (fn: () => unknown): AppError => {
  try {
    fn()
  } catch (e) {
    return e as AppError
  }
  throw new Error('did not throw')
}
const boom = (code: ErrorCode) => err(502, code, 'x')

describe('selectTargets', () => {
  it('uses every configured platform when none are named', () => {
    const all = [tg(), sl()]
    expect(selectTargets(all)).toEqual(all)
  })

  it('narrows to the named platforms, once each', () => {
    const [a, b, c] = [tg(), sl(), dc()]
    expect(selectTargets([a, b, c], ['discord', 'telegram', 'discord'])).toEqual([a, c])
  })

  it('answers 422 with a detail on platforms for one that is not configured', () => {
    const e = thrown(() => selectTargets([tg()], ['telegram', 'slack']))
    expect(e.status).toBe(422)
    expect(e.code).toBe('VALIDATION_ERROR')
    expect(e.extra.details).toEqual([{ field: 'platforms', issue: 'Platform "slack" is not configured.' }])
  })

  it('answers 503 NOT_CONFIGURED when no platform is configured', () => {
    for (const platforms of [undefined, ['slack' as const]]) {
      const e = thrown(() => selectTargets([], platforms))
      expect(e.status).toBe(503)
      expect(e.code).toBe('NOT_CONFIGURED')
    }
  })
})

describe('deliver', () => {
  const send = (t: NotificationRepository) => t.send('hi')

  it('reports each platform as sent', async () => {
    expect(await deliver([tg(), sl()], send)).toEqual({ telegram: 'sent', slack: 'sent' })
  })

  it('returns the results when some failed and some sent, and still sends to the rest', async () => {
    const ok = dc()
    const results = await deliver([tg(boom('TELEGRAM_ERROR')), sl(), ok], send)
    expect(results).toEqual({ telegram: 'failed', slack: 'sent', discord: 'sent' })
    expect(ok.sent).toEqual(['hi'])
  })

  it('rethrows the own error when the only target fails', async () => {
    const failure = err(502, ErrorCode.TELEGRAM_ERROR, 'x', { retryAfterSeconds: 30 })
    await expect(deliver([tg(failure)], send)).rejects.toBe(failure)
  })

  it('answers 502 NOTIFICATION_ERROR listing each code when several all fail', async () => {
    const e = await deliver([tg(boom('TELEGRAM_ERROR')), sl(new Error('raw')), dc(boom('DISCORD_ERROR'))], send).catch((x) => x)
    expect(e.status).toBe(502)
    expect(e.code).toBe('NOTIFICATION_ERROR')
    expect(e.extra.platforms).toEqual([
      { platform: 'telegram', code: 'TELEGRAM_ERROR' },
      { platform: 'slack', code: 'INTERNAL_ERROR' },
      { platform: 'discord', code: 'DISCORD_ERROR' }
    ])
    expect(JSON.stringify(e.extra)).not.toContain('raw')
  })
})
