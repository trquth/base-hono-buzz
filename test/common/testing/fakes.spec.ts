import { expect, it } from 'vitest'
import { NotificationRepository } from '../../../src/repositories/notification.repository.ts'
import { InMemoryNotificationRepository } from '../../../src/common/testing/fakes.ts'

it('records sent messages in order', async () => {
  const r = new InMemoryNotificationRepository()
  expect(r).toBeInstanceOf(NotificationRepository)
  await r.send('a')
  await r.send('b')
  expect(r.sent).toEqual(['a', 'b'])
})

it('fails with the given error and records nothing', async () => {
  const boom = new Error('boom')
  const r = new InMemoryNotificationRepository(boom)
  await expect(r.send('a')).rejects.toBe(boom)
  expect(r.sent).toEqual([])
})
