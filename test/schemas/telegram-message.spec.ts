import { describe, expect, it } from 'vitest'
import { telegramMessageSchema } from '../../src/schemas/telegram-message.schema.ts'

const BOT = '123456789:AAbbccddeeffgghhiijjkkllmmnnoo'
const base = { botToken: BOT, chatId: '-100123' }
const parse = (body: Record<string, unknown>) => telegramMessageSchema.safeParse({ ...base, ...body })
const issues = (body: Record<string, unknown>) => {
  const r = parse(body)
  expect(r.success).toBe(false)
  return r.error!.issues.map((i) => ({ path: i.path.join('.'), message: i.message }))
}

describe('telegramMessageSchema', () => {
  it('defaults parseMode to HTML, trims text and keeps the bot and chat', () => {
    expect(parse({ text: '  hi  ' }).data).toEqual({ ...base, text: 'hi', parseMode: 'HTML' })
  })

  it('turns a numeric chat id into a string and accepts an @channel name', () => {
    expect(parse({ chatId: -100123, text: 'x' }).data!.chatId).toBe('-100123')
    expect(parse({ chatId: '@my_channel', text: 'x' }).data!.chatId).toBe('@my_channel')
  })

  it('strips unknown keys', () => {
    expect(Object.keys(parse({ text: 'hi', chat_id: '1', target: 'x' }).data!).sort()).toEqual(['botToken', 'chatId', 'parseMode', 'text'])
  })

  it('accepts a full body', () => {
    const body = {
      text: '*APPLE*',
      parseMode: 'MarkdownV2',
      photoUrl: 'https://example.com/apple.png',
      buttons: [[{ text: '♥️ Remember', callbackData: 'remember' }, { text: 'Open', url: 'https://example.com' }]]
    }
    expect(parse(body).data).toEqual({ ...base, ...body })
  })

  it('rejects a missing or malformed bot token with a message that does not echo it', () => {
    for (const botToken of [undefined, '', 'abc', '1:short', 'x1:AAbbccddeeffgghhiijjkkllmm', `${BOT}!`]) {
      const [issue] = issues({ botToken, text: 'x' })
      expect(issue!.path).toBe('botToken')
      if (botToken) expect(issue!.message).not.toContain(botToken)
    }
  })

  it('rejects a missing or malformed chat id', () => {
    for (const chatId of [undefined, '', 'abc', '@ab', '@1abc', 1.5, '1 2', true]) {
      expect(issues({ chatId, text: 'x' })[0]!.path).toBe('chatId')
    }
  })

  it('rejects missing, empty or too long text', () => {
    expect(issues({})[0]!.path).toBe('text')
    expect(issues({ text: '   ' })[0]).toEqual({ path: 'text', message: 'Required.' })
    expect(issues({ text: 'a'.repeat(4097) })[0]).toEqual({ path: 'text', message: 'Must be at most 4096 characters.' })
    expect(parse({ text: 'a'.repeat(4096) }).success).toBe(true)
  })

  it('limits the caption to 1024 characters when photoUrl is set', () => {
    expect(issues({ text: 'a'.repeat(1025), photoUrl: 'https://x.test/a.png' })).toEqual([
      { path: 'text', message: 'Must be at most 1024 characters with a photo.' }
    ])
    expect(parse({ text: 'a'.repeat(1024), photoUrl: 'https://x.test/a.png' }).success).toBe(true)
  })

  it('rejects an unknown parseMode and a non-https photoUrl', () => {
    expect(issues({ text: 'x', parseMode: 'Markdown' })[0]).toEqual({ path: 'parseMode', message: 'Must be HTML, MarkdownV2 or plain.' })
    expect(issues({ text: 'x', photoUrl: 'http://x.test/a.png' })[0]).toEqual({ path: 'photoUrl', message: 'Must be an https URL.' })
  })

  it('needs exactly one of callbackData or url on a button', () => {
    for (const button of [{ text: 'b' }, { text: 'b', callbackData: 'x', url: 'https://x.test' }]) {
      expect(issues({ text: 'x', buttons: [[button]] })[0]).toEqual({
        path: 'buttons.0.0.callbackData',
        message: 'Give exactly one of callbackData or url.'
      })
    }
  })

  it('rejects a non-https button url, long callback data and bad button text', () => {
    expect(issues({ text: 'x', buttons: [[{ text: 'b', url: 'tg://x' }]] })[0]!.path).toBe('buttons.0.0.url')
    expect(parse({ text: 'x', buttons: [[{ text: 'b', callbackData: 'é'.repeat(32) }]] }).success).toBe(true)
    // "😀" is 4 bytes: 17 of them are 68 bytes, over the 64-byte limit.
    expect(issues({ text: 'x', buttons: [[{ text: 'b', callbackData: '😀'.repeat(17) }]] })[0]).toEqual({
      path: 'buttons.0.0.callbackData',
      message: 'Must be at most 64 bytes.'
    })
    expect(issues({ text: 'x', buttons: [[{ text: ' ', callbackData: 'a' }]] })[0]!.path).toBe('buttons.0.0.text')
    expect(issues({ text: 'x', buttons: [[{ text: 'a'.repeat(65), callbackData: 'a' }]] })[0]!.path).toBe('buttons.0.0.text')
  })

  it('limits the keyboard to 10 rows of 1 to 8 buttons', () => {
    const b = { text: 'b', callbackData: 'x' }
    expect(parse({ text: 'x', buttons: Array.from({ length: 10 }, () => Array(8).fill(b)) }).success).toBe(true)
    expect(issues({ text: 'x', buttons: Array.from({ length: 11 }, () => [b]) })[0]!.path).toBe('buttons')
    expect(issues({ text: 'x', buttons: [Array(9).fill(b)] })[0]!.path).toBe('buttons.0')
    expect(issues({ text: 'x', buttons: [[]] })[0]!.path).toBe('buttons.0')
    expect(issues({ text: 'x', buttons: [] })[0]!.path).toBe('buttons')
  })
})
