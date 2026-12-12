import { describe, expect, it } from 'vitest'
import { meNotifySchema } from '../../src/schemas/me-notify.schema.ts'

const BOT = '123456789:AAbbccddeeffgghhiijjkkllmmnnoo'
const parse = (body: Record<string, unknown>) => meNotifySchema.safeParse({ botToken: BOT, ...body })
const issues = (body: Record<string, unknown>) => {
  const r = parse(body)
  expect(r.success).toBe(false)
  return r.error!.issues.map((i) => ({ path: i.path.join('.'), message: i.message }))
}

describe('meNotifySchema', () => {
  it('defaults parseMode to HTML and trims text', () => {
    expect(parse({ text: '  hi  ' }).data).toEqual({ botToken: BOT, text: 'hi', parseMode: 'HTML' })
  })
  it('requires a well-formed bot token and never echoes it', () => {
    expect(issues({ botToken: undefined, text: 'hi' }).map((i) => i.path)).toEqual(['botToken'])
    const r = meNotifySchema.safeParse({ botToken: 'secret-not-a-token', text: 'hi' })
    expect(JSON.stringify(r.error?.issues)).not.toContain('secret-not-a-token')
  })
  it('rejects missing and whitespace-only text; limits text to 4096', () => {
    expect(issues({}).map((i) => i.path)).toEqual(['text'])
    expect(issues({ text: '  ' }).map((i) => i.path)).toEqual(['text'])
    expect(parse({ text: 'x'.repeat(4096) }).success).toBe(true)
    expect(parse({ text: 'x'.repeat(4097) }).success).toBe(false)
  })
  it('accepts parseMode HTML, MarkdownV2 and plain only', () => {
    for (const parseMode of ['HTML', 'MarkdownV2', 'plain']) expect(parse({ text: 'x', parseMode }).success).toBe(true)
    expect(issues({ text: 'x', parseMode: 'markdown' }).map((i) => i.path)).toEqual(['parseMode'])
  })
  it('accepts a photo, limits its caption to 1024 and requires https', () => {
    expect(parse({ text: 'x'.repeat(1024), photoUrl: 'https://e.com/a.png' }).success).toBe(true)
    expect(issues({ text: 'x'.repeat(1025), photoUrl: 'https://e.com/a.png' }).map((i) => i.path)).toEqual(['text'])
    expect(parse({ text: 'x', photoUrl: 'http://e.com/a.png' }).success).toBe(false)
  })
  it('accepts buttons with exactly one of callbackData or url', () => {
    expect(parse({ text: 'x', buttons: [[{ text: 'A', callbackData: 'a' }, { text: 'B', url: 'https://e.com' }]] }).success).toBe(true)
    expect(parse({ text: 'x', buttons: [[{ text: 'A' }]] }).success).toBe(false)
    expect(parse({ text: 'x', buttons: [[{ text: 'A', callbackData: 'a', url: 'https://e.com' }]] }).success).toBe(false)
    expect(parse({ text: 'x', buttons: [] }).success).toBe(false)
  })
  it('strips chatId, title and other unknown keys', () => {
    expect(Object.keys(parse({ text: 'hi', chatId: '1', title: 'T', platforms: ['slack'] }).data!).sort()).toEqual(['botToken', 'parseMode', 'text'])
  })
})
