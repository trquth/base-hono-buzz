import { describe, expect, it } from 'vitest'
import type { NotifyInput } from '../../src/schemas/notify.schema.ts'
import { formatBuildMessage, notifyBuild } from '../../src/services/notify.service.ts'
import { InMemoryNotificationRepository } from '../../src/common/testing/fakes.ts'

const input: NotifyInput = {
  status: 'failure',
  repo: 'acme/app',
  branch: 'main',
  commit: '0123456789abcdef',
  workflow: 'CI',
  runUrl: 'https://github.com/acme/app/actions/runs/1'
}

describe('formatBuildMessage', () => {
  it.each([
    ['success', '✅ Build succeeded'],
    ['failure', '❌ Build failed'],
    ['cancelled', '⚠️ Build cancelled']
  ] as const)('starts with the %s headline', (status, headline) => {
    expect(formatBuildMessage({ ...input, status }).split('\n')[0]).toBe(headline)
  })

  it('has one labelled line per field, with a 7-character commit', () => {
    expect(formatBuildMessage(input)).toBe(
      [
        '❌ Build failed',
        'Repo: acme/app',
        'Branch: main',
        'Commit: 0123456',
        'Workflow: CI',
        'Run: https://github.com/acme/app/actions/runs/1'
      ].join('\n')
    )
  })

  it('includes the note before the run link when given', () => {
    const lines = formatBuildMessage({ ...input, message: 'Deployed to staging' }).split('\n')
    expect(lines.at(-2)).toBe('Note: Deployed to staging')
    expect(lines.at(-1)).toMatch(/^Run: /)
  })

  it('keeps a short commit whole', () => {
    expect(formatBuildMessage({ ...input, commit: 'abc' })).toContain('Commit: abc\n')
  })
})

describe('notifyBuild', () => {
  it('sends one formatted message through the repository', async () => {
    const repo = new InMemoryNotificationRepository()
    await notifyBuild(repo, input)
    expect(repo.sent).toEqual([formatBuildMessage(input)])
  })

  it('propagates a delivery failure unchanged', async () => {
    const boom = new Error('boom')
    await expect(notifyBuild(new InMemoryNotificationRepository(boom), input)).rejects.toBe(boom)
  })
})
