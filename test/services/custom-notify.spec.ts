import { describe, expect, it } from 'vitest'
import { InMemoryNotificationRepository } from '../../src/common/testing/fakes.ts'
import { notifyCustom } from '../../src/services/custom-notify.service.ts'

describe('notifyCustom', () => {
  it('sends plain text as written, without the html option', async () => {
    const repo = new InMemoryNotificationRepository()
    await notifyCustom(repo, { text: 'use <b> & </b>', format: 'plain' })
    expect(repo.sent).toEqual(['use <b> & </b>'])
    expect(repo.sentWith).toEqual([{ markup: false }])
  })
  it('sends html as given with the html option', async () => {
    const repo = new InMemoryNotificationRepository()
    await notifyCustom(repo, { text: '<b>x</b> &amp; y', format: 'html' })
    expect(repo.sent).toEqual(['<b>x</b> &amp; y'])
    expect(repo.sentWith).toEqual([{ markup: true }])
  })
  it('propagates a delivery failure unchanged', async () => {
    const boom = new Error('boom')
    await expect(notifyCustom(new InMemoryNotificationRepository(boom), { text: 'x', format: 'plain' })).rejects.toBe(boom)
  })
})
