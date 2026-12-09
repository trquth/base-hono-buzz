import type { Platform } from '../common/notify/platform.ts'
import { truncate } from '../common/notify/text.ts'
import { escapeDiscord, DISCORD_MAX_LENGTH } from '../lib/discord.ts'
import { escapeSlack, SLACK_MAX_LENGTH } from '../lib/slack.ts'
import { escapeHtml, escapeHtmlAttribute, MAX_MESSAGE_LENGTH } from '../lib/telegram.ts'
import type { NotifyInput } from '../schemas/notify.schema.ts'
import type { NotificationRepository } from '../repositories/notification.repository.ts'

/** How one platform writes bold text, escaped values and the run link. Only the service writes markup; values never do. */
type Style = {
  limit: number
  bold: (text: string) => string
  /** Escapes a caller value so the platform shows it as written. */
  esc: (text: string) => string
  link: (url: string, text: string) => string
  /** A bare URL shown as text (the live site). */
  url: (url: string) => string
}

const STYLES: Record<Platform, Style> = {
  telegram: {
    limit: MAX_MESSAGE_LENGTH,
    bold: (t) => `<b>${t}</b>`,
    esc: escapeHtml,
    link: (url, text) => `<a href="${escapeHtmlAttribute(url)}">${text}</a>`,
    url: escapeHtml
  },
  slack: {
    limit: SLACK_MAX_LENGTH,
    bold: (t) => `*${t}*`,
    esc: escapeSlack,
    // `|` ends the URL in <url|text>, so it is encoded.
    link: (url, text) => `<${escapeSlack(url).replace(/\|/g, '%7C')}|${text}>`,
    url: escapeSlack
  },
  discord: {
    limit: DISCORD_MAX_LENGTH,
    bold: (t) => `**${t}**`,
    esc: escapeDiscord,
    // Angle brackets stop Discord from adding an embed; `>` and whitespace would end the URL, so they are encoded.
    link: (url, text) => `[${text}](<${encodeUrl(url)}>)`,
    url: (url) => `<${encodeUrl(url)}>`
  }
}

function encodeUrl(url: string): string {
  return url.replace(/[>\s]/g, (c) => encodeURIComponent(c))
}

/** Free-text value caps tried, in order, when the message is still over the platform limit. */
const FIELD_CAPS = [80, 40]

type Parts = { note: string | undefined; cap: number }

function render(input: NotifyInput, style: Style, { note, cap }: Parts): string {
  const val = (text: string) => style.esc(truncate(text, cap))
  const succeeded = input.status === 'success'
  const project = input.project ?? input.repo.split('/').pop() ?? input.repo
  const lines = [
    succeeded ? `✅ 🎉 ${style.bold('Build succeeded')}` : `❌ 🚨 ${style.bold('Build failed')}`,
    `🧩 Project: ${val(project)}`
  ]
  if (succeeded && input.liveUrl) lines.push(`🚀 Live: ${style.url(input.liveUrl)}`)
  if (!succeeded) lines.push(`💥 Job: ${val(input.failedStage ?? 'Workflow')} (${input.status})`)
  lines.push(
    `📦 Repo: ${val(input.repo)}`,
    `🌿 Branch: ${val(input.branch)}`,
    `🔖 Commit: ${style.esc(input.commit.slice(0, 7))}`,
    `⚙️ Workflow: ${val(input.workflow)}`
  )
  if (note) lines.push(`📝 Note: ${style.esc(note)}`)
  if (input.actor) lines.push(`👤 By: ${val(input.actor)}`)
  lines.push(`🔗 ${style.link(input.runUrl, 'View run')}`)
  return lines.join('\n')
}

/**
 * The build message in the layout of the Lexigram990 workflows, written in the platform's own markup (Telegram HTML,
 * Slack mrkdwn, Discord Markdown). Every value is escaped here; a cancelled run reads as a failure, with the outcome in
 * the Job line. If escaping pushes it over the platform limit, the note is shortened first, then the free-text fields,
 * so the run link is kept; only as a last resort is the whole text shortened.
 */
export function formatBuildMessage(input: NotifyInput, platform: Platform = 'telegram'): string {
  const style = STYLES[platform]
  let note = input.message || undefined
  let text = render(input, style, { note, cap: Infinity })
  if (text.length <= style.limit) return text

  while (note) {
    const next = truncate(note, note.length - (text.length - style.limit) - 1)
    note = next && next.length < note.length ? next : undefined
    text = render(input, style, { note, cap: Infinity })
    if (text.length <= style.limit) return text
  }
  for (const cap of FIELD_CAPS) {
    text = render(input, style, { note: undefined, cap })
    if (text.length <= style.limit) return text
  }
  return truncate(text, style.limit)
}

/** Formats the report for the repository's platform and sends it. Delivery errors propagate unchanged. */
export async function notifyBuild(notifications: NotificationRepository, input: NotifyInput): Promise<void> {
  await notifications.send(formatBuildMessage(input, notifications.platform), { markup: true })
}
