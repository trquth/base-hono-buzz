import { AppError, ErrorCode, err } from '../common/http/error-code.ts'
import type { Platform } from '../common/notify/platform.ts'
import type { NotificationRepository } from '../repositories/notification.repository.ts'

export type DeliveryResults = Partial<Record<Platform, 'sent' | 'failed'>>

/**
 * The repositories a request targets: the named platforms, or every configured one when none are named.
 * 503 when nothing is configured; 422 when a named platform is not configured. The server fixes the destinations.
 */
export function selectTargets(notifiers: NotificationRepository[], platforms?: Platform[]): NotificationRepository[] {
  if (notifiers.length === 0) {
    throw err(503, ErrorCode.NOT_CONFIGURED, 'No notification platform is configured.')
  }
  if (!platforms) return notifiers

  const wanted = [...new Set(platforms)]
  const missing = wanted.filter((p) => !notifiers.some((n) => n.platform === p))
  if (missing.length > 0) {
    const details = missing.map((p) => ({ field: 'platforms', issue: `Platform "${p}" is not configured.` }))
    throw err(422, ErrorCode.VALIDATION_ERROR, details[0]!.issue, { details })
  }
  return notifiers.filter((n) => wanted.includes(n.platform))
}

/** The repository of one platform, for an endpoint that names it in the path. 503 when it is not configured. */
export function selectPlatform(notifiers: NotificationRepository[], platform: Platform): NotificationRepository {
  const target = notifiers.find((n) => n.platform === platform)
  if (!target) throw err(503, ErrorCode.NOT_CONFIGURED, `Platform ${platform} is not configured.`)
  return target
}

/**
 * Sends to every target; one failing platform never blocks the others. Returns each platform's result when at least
 * one sent. When all failed: a single target rethrows its own error (so Telegram keeps TELEGRAM_ERROR and
 * Retry-After); several give 502 NOTIFICATION_ERROR listing each platform's code.
 */
export async function deliver(
  targets: NotificationRepository[],
  send: (target: NotificationRepository) => Promise<void>
): Promise<DeliveryResults> {
  const settled = await Promise.allSettled(targets.map((t) => send(t)))
  const results: DeliveryResults = {}
  targets.forEach((t, i) => {
    results[t.platform] = settled[i]!.status === 'fulfilled' ? 'sent' : 'failed'
  })
  if (settled.some((s) => s.status === 'fulfilled')) return results

  if (targets.length === 1) throw (settled[0] as PromiseRejectedResult).reason
  const failures = targets.map((t, i) => {
    const reason = (settled[i] as PromiseRejectedResult).reason
    return { platform: t.platform, code: reason instanceof AppError ? reason.code : ErrorCode.INTERNAL_ERROR }
  })
  throw err(502, ErrorCode.NOTIFICATION_ERROR, 'Could not send the notification to any platform.', { platforms: failures })
}
