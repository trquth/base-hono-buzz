import { afterEach, expect, it, vi } from 'vitest'
import { AppError } from '../../src/common/http/error-code.ts'
import { NotificationRepository } from '../../src/repositories/notification.repository.ts'
import { TelegramNotificationRepository } from '../../src/repositories/telegram-notification.repository.ts'

afterEach(() => vi.unstubAllGlobals())

const repo = () => new TelegramNotificationRepository({ botToken: '1:TOKEN', chatId: '-5' })

it('is a NotificationRepository', () => {
  expect(repo()).toBeInstanceOf(NotificationRepository)
})

it('sends with the bound bot token and chat id', async () => {
  const f = vi.fn(async (_url: string | URL | Request, _init?: RequestInit) => new Response(JSON.stringify({ ok: true })))
  vi.stubGlobal('fetch', f)
  await repo().send('hello')
  expect(String(f.mock.calls[0]![0])).toBe('https://api.telegram.org/bot1:TOKEN/sendMessage')
  expect(JSON.parse(String(f.mock.calls[0]![1]?.body))).toMatchObject({ chat_id: '-5', text: 'hello' })
})

it('propagates TELEGRAM_ERROR', async () => {
  vi.stubGlobal('fetch', async () => new Response(JSON.stringify({ ok: false, error_code: 400 })))
  const e = (await repo().send('x').catch((x: unknown) => x)) as AppError
  expect(e).toBeInstanceOf(AppError)
  expect(e.code).toBe('TELEGRAM_ERROR')
})
