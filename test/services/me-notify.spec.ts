import { describe, expect, it } from 'vitest'
import { InMemoryMessageRepository } from '../../src/common/testing/fakes.ts'
import { notifyMe } from '../../src/services/me-notify.service.ts'

const creds = { botToken: '123456789:AAbbccddeeffgghhiijjkkllmmnnoo', chatId: '-1' }

describe('me-notify service', () => {
  it('sends text, parse mode, photo and buttons as a direct message and returns the id', async () => {
    const fake = new InMemoryMessageRepository(creds)
    const result = await notifyMe(fake, {
      text: '<b>Hi</b>',
      parseMode: 'HTML',
      photoUrl: 'https://e.com/a.png',
      buttons: [[{ text: 'Yes', callbackData: 'y' }, { text: 'Docs', url: 'https://e.com' }]]
    })
    expect(result).toEqual({ messageId: 1 })
    expect(fake.sent[0]!.message).toEqual({
      text: '<b>Hi</b>',
      parseMode: 'HTML',
      photoUrl: 'https://e.com/a.png',
      buttons: [[{ text: 'Yes', callbackData: 'y' }, { text: 'Docs', url: 'https://e.com' }]]
    })
  })
  it('propagates a delivery error', async () => {
    const fake = new InMemoryMessageRepository(creds, new Error('boom'))
    await expect(notifyMe(fake, { text: 'hi', parseMode: 'plain' })).rejects.toThrow('boom')
  })
})
