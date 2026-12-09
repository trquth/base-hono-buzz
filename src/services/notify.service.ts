import type { NotifyInput } from '../schemas/notify.schema.ts'
import type { NotificationRepository } from '../repositories/notification.repository.ts'

const HEADLINE: Record<NotifyInput['status'], string> = {
  success: '✅ Build succeeded',
  failure: '❌ Build failed',
  cancelled: '⚠️ Build cancelled'
}

/** Plain text: the notification repository escapes and sends it. */
export function formatBuildMessage(input: NotifyInput): string {
  const lines = [
    HEADLINE[input.status],
    `Repo: ${input.repo}`,
    `Branch: ${input.branch}`,
    `Commit: ${input.commit.slice(0, 7)}`,
    `Workflow: ${input.workflow}`
  ]
  if (input.message) lines.push(`Note: ${input.message}`)
  lines.push(`Run: ${input.runUrl}`)
  return lines.join('\n')
}

/** Formats the report and sends it. Delivery errors propagate unchanged. */
export async function notifyBuild(notifications: NotificationRepository, input: NotifyInput): Promise<void> {
  await notifications.send(formatBuildMessage(input))
}
