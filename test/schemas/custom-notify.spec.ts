import { describe, expect, it } from 'vitest'
import { customNotifySchema } from '../../src/schemas/custom-notify.schema.ts'

const fields = (input: unknown) => {
  const r = customNotifySchema.safeParse(input)
  return r.success ? [] : [...new Set(r.error.issues.map((i) => i.path.join('.')))].sort()
}

describe('customNotifySchema', () => {
  it('accepts plain and html and defaults to plain', () => {
    expect(customNotifySchema.parse({ text: 'hi' })).toEqual({ text: 'hi', format: 'plain' })
    expect(customNotifySchema.parse({ text: '<b>hi</b>', format: 'html' }).format).toBe('html')
  })
  it('rejects missing, empty and whitespace-only text', () => {
    expect(fields({})).toEqual(['text'])
    expect(fields({ text: '' })).toEqual(['text'])
    expect(fields({ text: '   ' })).toEqual(['text'])
  })
  it('accepts 4096 characters and rejects 4097', () => {
    expect(fields({ text: 'x'.repeat(4096) })).toEqual([])
    expect(fields({ text: 'x'.repeat(4097) })).toEqual(['text'])
  })
  it('rejects an unknown format', () => {
    expect(fields({ text: 'hi', format: 'markdown' })).toEqual(['format'])
  })
  it('strips unknown keys', () => {
    expect(customNotifySchema.parse({ text: 'hi', chatId: '999', botToken: 'x' })).toEqual({ text: 'hi', format: 'plain' })
  })
})
