import { afterEach, describe, expect, it, vi } from 'vitest'
import { TelegramMessageRepository } from '../../src/repositories/telegram-message.repository.ts'

afterEach(() => vi.unstubAllGlobals())

describe('TelegramMessageRepository', () => {
  it('sends with the given bot to the given chat and returns the message id', async () => {
    const f = vi.fn(async () => new Response(JSON.stringify({ ok: true, result: { message_id: 9 } })))
    vi.stubGlobal('fetch', f)
    const repo = new TelegramMessageRepository({ botToken: '1:BOT', chatId: '-77' })
    await expect(repo.send({ text: 'hi', parseMode: 'HTML' })).resolves.toEqual({ messageId: 9 })
    const [url, init] = f.mock.calls[0]! as unknown as [string, RequestInit]
    expect(url).toBe('https://api.telegram.org/bot1:BOT/sendMessage')
    expect(JSON.parse(String(init.body)).chat_id).toBe('-77')
  })

  it('throws a TELEGRAM_ERROR that does not contain the token', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({ ok: false, error_code: 401 }, { status: 401 })))
    const repo = new TelegramMessageRepository({ botToken: '1:SECRET-BOT', chatId: '-77' })
    const e = (await repo.send({ text: 'hi', parseMode: 'HTML' }).catch((x: unknown) => x)) as Error & { code?: string }
    expect(e).toMatchObject({ code: 'TELEGRAM_ERROR' })
    expect(JSON.stringify({ m: e.message, s: String(e) })).not.toContain('SECRET-BOT')
  })
})
