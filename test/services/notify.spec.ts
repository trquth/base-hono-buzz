import { describe, expect, it } from 'vitest'
import { InMemoryNotificationRepository } from '../../src/common/testing/fakes.ts'
import { notifySchema, type NotifyInput } from '../../src/schemas/notify.schema.ts'
import { formatBuildMessage, notifyBuild } from '../../src/services/notify.service.ts'

const RUN = 'https://github.com/acme/app/actions/runs/1'
const input: NotifyInput = {
  status: 'success',
  repo: 'acme/app',
  branch: 'main',
  commit: '0123456789abcdef',
  workflow: 'CI',
  runUrl: RUN
}
/** Every field at its schema limit, each filled with `ch`. */
function worst(ch: string): NotifyInput {
  return notifySchema.parse({
    status: 'failure',
    repo: ch.repeat(200),
    branch: ch.repeat(200),
    commit: ch.repeat(64),
    workflow: ch.repeat(200),
    runUrl: 'https://x.dev/' + 'u'.repeat(486),
    message: ch.repeat(1000),
    project: ch.repeat(200),
    actor: ch.repeat(100),
    liveUrl: 'https://x.dev/' + 'l'.repeat(486),
    failedStage: ch.repeat(200)
  })
}
const lines = (i: Partial<NotifyInput> = {}) => formatBuildMessage({ ...input, ...i }).split('\n')

describe('formatBuildMessage', () => {
  it('formats a success in the Lexigram990 layout', () => {
    expect(lines({ actor: 'dev' })).toEqual([
      '✅ 🎉 <b>Build succeeded</b>',
      '🧩 Project: app',
      '📦 Repo: acme/app',
      '🌿 Branch: main',
      '🔖 Commit: 0123456',
      '⚙️ Workflow: CI',
      '👤 By: dev',
      `🔗 <a href="${RUN}">View run</a>`
    ])
  })

  it('formats a failure with the failed stage', () => {
    const l = lines({ status: 'failure', failedStage: 'Build and test' })
    expect(l[0]).toBe('❌ 🚨 <b>Build failed</b>')
    expect(l[1]).toBe('🧩 Project: app')
    expect(l[2]).toBe('💥 Job: Build and test (failure)')
  })

  it('falls back to "Workflow" when no stage is given', () => {
    expect(lines({ status: 'failure' })[2]).toBe('💥 Job: Workflow (failure)')
  })

  it('reads a cancelled run as a failure, with the outcome in the job line', () => {
    const l = lines({ status: 'cancelled' })
    expect(l[0]).toBe('❌ 🚨 <b>Build failed</b>')
    expect(l[2]).toBe('💥 Job: Workflow (cancelled)')
    expect(l.join('\n')).not.toContain('succeeded')
  })

  it('shows the live URL after the project line on success only', () => {
    expect(lines({ liveUrl: 'https://app.example.com' })[2]).toBe('🚀 Live: https://app.example.com')
    expect(lines({ status: 'failure', liveUrl: 'https://app.example.com' }).join('\n')).not.toContain('Live')
  })

  it('uses an explicit project, else the repository name', () => {
    expect(lines({ project: 'Lexigram990 API' })[1]).toBe('🧩 Project: Lexigram990 API')
    expect(lines({ repo: 'solo' })[1]).toBe('🧩 Project: solo')
  })

  it('omits the optional lines when the fields are absent', () => {
    const text = formatBuildMessage(input)
    for (const label of ['Note', 'By', 'Live', 'Job']) expect(text).not.toContain(label)
  })

  it('puts the note after the workflow line', () => {
    const l = lines({ message: 'Deployed to staging' })
    expect(l[l.indexOf('⚙️ Workflow: CI') + 1]).toBe('📝 Note: Deployed to staging')
  })

  it('shows a 7-character commit, and a short commit whole', () => {
    expect(formatBuildMessage(input)).toContain('0123456')
    expect(formatBuildMessage(input)).not.toContain('0123456789')
    expect(lines({ commit: 'abc' })).toContain('🔖 Commit: abc')
  })

  it('escapes markup in every value and adds no tags of its own', () => {
    const evil = '<script>alert(1)</script>'
    const text = formatBuildMessage({
      ...input,
      status: 'failure',
      repo: `a/${evil}`,
      branch: evil,
      commit: evil,
      workflow: evil,
      message: 'a & b <i>',
      project: evil,
      actor: evil,
      failedStage: evil,
      liveUrl: undefined
    })
    expect(text).not.toContain('<script>')
    expect(text).toContain('&lt;script&gt;alert(1)&lt;/script&gt;')
    expect(text).toContain('a &amp; b &lt;i&gt;')
    expect([...text.matchAll(/<\/?(\w+)/g)].map((m) => m[1]).sort()).toEqual(['a', 'a', 'b', 'b'])
  })

  it('escapes the live URL as text', () => {
    expect(lines({ liveUrl: 'https://x.dev/?a=1&b=<2>' })[2]).toBe('🚀 Live: https://x.dev/?a=1&amp;b=&lt;2&gt;')
  })

  it('escapes quotes in the run link so the attribute cannot be closed early', () => {
    const last = lines({ runUrl: 'https://x.dev/a"b&c' }).at(-1)!
    expect(last).toBe('🔗 <a href="https://x.dev/a&quot;b&amp;c">View run</a>')
  })

  it('stays within 4096 characters with every field at its limit', () => {
    // Telegram counts characters after parsing, so the raw (escaped) length is an upper bound.
    const worst = notifySchema.parse({
      status: 'failure',
      repo: 'r'.repeat(200),
      branch: 'b'.repeat(200),
      commit: 'c'.repeat(64),
      workflow: 'w'.repeat(200),
      runUrl: 'https://x.dev/' + 'u'.repeat(486),
      message: 'm'.repeat(1000),
      project: 'p'.repeat(200),
      actor: 'a'.repeat(100),
      liveUrl: 'https://x.dev/' + 'l'.repeat(486),
      failedStage: 's'.repeat(200)
    })
    expect(formatBuildMessage(worst).length).toBeLessThanOrEqual(4096)
  })
})

describe('formatBuildMessage on Slack', () => {
  const slack = (i: Partial<NotifyInput> = {}) => formatBuildMessage({ ...input, ...i }, 'slack').split('\n')

  it('uses the same layout with mrkdwn', () => {
    expect(slack({ actor: 'dev', project: 'Lexi' })).toEqual([
      '✅ 🎉 *Build succeeded*',
      '🧩 Project: Lexi',
      '📦 Repo: acme/app',
      '🌿 Branch: main',
      '🔖 Commit: 0123456',
      '⚙️ Workflow: CI',
      '👤 By: dev',
      `🔗 <${RUN}|View run>`
    ])
  })

  it('reads a cancelled run as a failure with the job line', () => {
    const l = slack({ status: 'cancelled', failedStage: 'Deploy' })
    expect(l[0]).toBe('❌ 🚨 *Build failed*')
    expect(l[2]).toBe('💥 Job: Deploy (cancelled)')
  })

  it('cannot inject mentions or links through a value', () => {
    const text = formatBuildMessage({ ...input, branch: '<!channel>', message: '<https://evil.dev|click> & more' }, 'slack')
    expect(text).toContain('🌿 Branch: &lt;!channel&gt;')
    expect(text).toContain('📝 Note: &lt;https://evil.dev|click&gt; &amp; more')
    expect(text.match(/</g)).toHaveLength(1)
  })

  it('encodes a pipe in the run URL so the link text cannot change', () => {
    expect(slack({ runUrl: 'https://x.dev/a|b&c' }).at(-1)).toBe('🔗 <https://x.dev/a%7Cb&amp;c|View run>')
  })

  it('stays within the Slack limit with every field at its limit', () => {
    expect(formatBuildMessage(worst('&'), 'slack').length).toBeLessThanOrEqual(3000)
  })
})

describe('formatBuildMessage on Discord', () => {
  const discord = (i: Partial<NotifyInput> = {}) => formatBuildMessage({ ...input, ...i }, 'discord').split('\n')

  it('uses the same layout with Markdown', () => {
    expect(discord({ actor: 'dev' })).toEqual([
      '✅ 🎉 **Build succeeded**',
      '🧩 Project: app',
      '📦 Repo: acme/app',
      '🌿 Branch: main',
      '🔖 Commit: 0123456',
      '⚙️ Workflow: CI',
      '👤 By: dev',
      `🔗 [View run](<${RUN}>)`
    ])
  })

  it('shows the live URL without an embed', () => {
    expect(discord({ liveUrl: 'https://app.example.com/a_b' })[2]).toBe('🚀 Live: <https://app.example.com/a_b>')
  })

  it('escapes Markdown in values so they are shown as written', () => {
    const l = discord({ branch: 'feat/**x**', message: '[click](https://evil.dev) `x`' })
    expect(l).toContain('🌿 Branch: feat/\\*\\*x\\*\\*')
    expect(l).toContain('📝 Note: \\[click\\]\\(https://evil.dev\\) \\`x\\`')
  })

  it('encodes characters that would end the link URL', () => {
    expect(discord({ runUrl: 'https://x.dev/a>b c' }).at(-1)).toBe('🔗 [View run](<https://x.dev/a%3Eb%20c>)')
  })

  it('stays within 2000 characters with every field at its limit, keeping the run link', () => {
    for (const ch of ['a', '*']) {
      const text = formatBuildMessage(worst(ch), 'discord')
      expect(text.length).toBeLessThanOrEqual(2000)
      expect(text).toContain('[View run](<https://x.dev/')
    }
  })

  it('shortens the note first, keeping the other fields whole', () => {
    const text = formatBuildMessage({ ...worst('a'), message: 'n'.repeat(1000) }, 'discord')
    expect(text.length).toBeLessThanOrEqual(2000)
    expect(text).toContain('📦 Repo: ' + 'a'.repeat(200))
  })
})

describe('formatBuildMessage limits on Telegram', () => {
  it('fits 4096 characters even when escaping expands every character', () => {
    const text = formatBuildMessage(worst('&'), 'telegram')
    expect(text.length).toBeLessThanOrEqual(4096)
    expect(text).toContain('View run</a>')
  })
})

describe('notifyBuild', () => {
  it('formats for the repository platform', async () => {
    const repo = new InMemoryNotificationRepository(undefined, 'discord')
    await notifyBuild(repo, input)
    expect(repo.sent).toEqual([formatBuildMessage(input, 'discord')])
  })

  it('sends one formatted HTML message through the repository', async () => {
    const repo = new InMemoryNotificationRepository()
    await notifyBuild(repo, input)
    expect(repo.sent).toEqual([formatBuildMessage(input)])
    expect(repo.sentWith).toEqual([{ markup: true }])
  })

  it('propagates a delivery failure unchanged', async () => {
    const boom = new Error('boom')
    await expect(notifyBuild(new InMemoryNotificationRepository(boom), input)).rejects.toBe(boom)
  })
})
