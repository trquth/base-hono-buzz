import { escapeHtml, escapeHtmlAttribute } from '../lib/telegram.ts'
import type { NotifyInput } from '../schemas/notify.schema.ts'
import type { NotificationRepository } from '../repositories/notification.repository.ts'

/**
 * The build message, in the layout of the Lexigram990 workflows, as Telegram HTML. Every value is escaped here;
 * the markup (`<b>`, `<a>`) is the only HTML and never comes from the caller. A cancelled run reads as a failure,
 * with the outcome in the Job line.
 */
export function formatBuildMessage(input: NotifyInput): string {
  const succeeded = input.status === 'success'
  const project = input.project ?? input.repo.split('/').pop() ?? input.repo
  const lines = [succeeded ? '✅ 🎉 <b>Build succeeded</b>' : '❌ 🚨 <b>Build failed</b>', `🧩 Project: ${escapeHtml(project)}`]
  if (succeeded && input.liveUrl) lines.push(`🚀 Live: ${escapeHtml(input.liveUrl)}`)
  if (!succeeded) lines.push(`💥 Job: ${escapeHtml(input.failedStage ?? 'Workflow')} (${input.status})`)
  lines.push(
    `📦 Repo: ${escapeHtml(input.repo)}`,
    `🌿 Branch: ${escapeHtml(input.branch)}`,
    `🔖 Commit: ${escapeHtml(input.commit.slice(0, 7))}`,
    `⚙️ Workflow: ${escapeHtml(input.workflow)}`
  )
  if (input.message) lines.push(`📝 Note: ${escapeHtml(input.message)}`)
  if (input.actor) lines.push(`👤 By: ${escapeHtml(input.actor)}`)
  lines.push(`🔗 <a href="${escapeHtmlAttribute(input.runUrl)}">View run</a>`)
  return lines.join('\n')
}

/** Formats the report and sends it. Delivery errors propagate unchanged. */
export async function notifyBuild(notifications: NotificationRepository, input: NotifyInput): Promise<void> {
  await notifications.send(formatBuildMessage(input), { html: true })
}
