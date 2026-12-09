import { describe, expect, it } from 'vitest'
import { notifySchema } from '../../src/schemas/notify.schema.ts'

const valid = {
  status: 'success',
  repo: 'acme/app',
  branch: 'main',
  commit: '0123456789abcdef',
  workflow: 'CI',
  runUrl: 'https://github.com/acme/app/actions/runs/1'
}
const fields = (input: unknown) => {
  const r = notifySchema.safeParse(input)
  return r.success ? [] : [...new Set(r.error.issues.map((i) => i.path.join('.')))].sort()
}

describe('notifySchema', () => {
  it('accepts a valid report with and without a note', () => {
    expect(notifySchema.safeParse(valid).success).toBe(true)
    expect(notifySchema.safeParse({ ...valid, message: 'Deployed to staging' }).success).toBe(true)
  })

  it.each(['success', 'failure', 'cancelled'])('accepts status %s', (status) => {
    expect(notifySchema.safeParse({ ...valid, status }).success).toBe(true)
  })

  it('rejects an unknown status', () => {
    expect(fields({ ...valid, status: 'done' })).toEqual(['status'])
  })

  it('reports every missing or malformed field', () => {
    const { repo: _repo, ...rest } = valid
    expect(fields({ ...rest, runUrl: 'not a url' })).toEqual(['repo', 'runUrl'])
  })

  it('rejects empty and whitespace-only strings', () => {
    expect(fields({ ...valid, branch: '   ' })).toEqual(['branch'])
  })

  it('requires an https run link', () => {
    expect(fields({ ...valid, runUrl: 'http://example.com/run' })).toEqual(['runUrl'])
    expect(fields({ ...valid, runUrl: 'javascript:alert(1)' })).toEqual(['runUrl'])
  })

  it('enforces the length limits', () => {
    expect(fields({ ...valid, message: 'x'.repeat(1001) })).toEqual(['message'])
    expect(fields({ ...valid, message: 'x'.repeat(1000) })).toEqual([])
    expect(fields({ ...valid, repo: 'x'.repeat(201) })).toEqual(['repo'])
    expect(fields({ ...valid, commit: 'x'.repeat(65) })).toEqual(['commit'])
    expect(fields({ ...valid, runUrl: 'https://a.dev/' + 'x'.repeat(500) })).toEqual(['runUrl'])
  })

  it('accepts the optional project fields', () => {
    const r = notifySchema.safeParse({ ...valid, project: 'Lexigram990', actor: 'dev', liveUrl: 'https://app.example.com', failedStage: 'Build and test' })
    expect(r.success).toBe(true)
  })

  it('rejects empty optional fields and a non-https live URL', () => {
    expect(fields({ ...valid, project: '', actor: ' ', failedStage: '' })).toEqual(['actor', 'failedStage', 'project'])
    expect(fields({ ...valid, liveUrl: 'http://app.example.com' })).toEqual(['liveUrl'])
    expect(fields({ ...valid, liveUrl: 'nope' })).toEqual(['liveUrl'])
  })

  it('enforces the optional field limits (inclusive)', () => {
    expect(fields({ ...valid, project: 'x'.repeat(201) })).toEqual(['project'])
    expect(fields({ ...valid, project: 'x'.repeat(200) })).toEqual([])
    expect(fields({ ...valid, actor: 'x'.repeat(101) })).toEqual(['actor'])
    expect(fields({ ...valid, failedStage: 'x'.repeat(201) })).toEqual(['failedStage'])
    expect(fields({ ...valid, liveUrl: 'https://a.dev/' + 'x'.repeat(500) })).toEqual(['liveUrl'])
  })

  it('trims strings and strips unknown keys', () => {
    const r = notifySchema.parse({ ...valid, repo: '  acme/app ', chatId: '999', botToken: 'x' })
    expect(r.repo).toBe('acme/app')
    expect(r).not.toHaveProperty('chatId')
    expect(r).not.toHaveProperty('botToken')
  })
})
