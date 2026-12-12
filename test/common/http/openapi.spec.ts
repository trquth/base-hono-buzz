import { describe, expect, it } from 'vitest'
import { createApp } from '../../../src/app.ts'
import { InMemoryNotificationRepository } from '../../../src/common/testing/fakes.ts'

const env = { SWAGGER_ENABLED: 'true', SWAGGER_USER: 'u', SWAGGER_PASSWORD: 'p' } as unknown as Env

async function document() {
  const res = await createApp({ notifiers: [new InMemoryNotificationRepository()] }).request(
    '/docs-json',
    { headers: { authorization: `Basic ${btoa('u:p')}` } },
    env
  )
  return (await res.json()) as any
}

describe('OpenAPI document', () => {
  it('describes every route', async () => {
    const doc = await document()
    expect(Object.keys(doc.paths).sort()).toEqual(
      [
        '/',
        '/health',
        '/notify',
        '/notify/custom',
        ...['telegram', 'slack', 'discord'].flatMap((p) => [`/notify/${p}/build`, `/notify/${p}/custom`]),
        '/notify/telegram/messages',
        '/notify/telegram/me'
      ].sort()
    )
    expect(doc.paths['/health'].get).toBeDefined()
    expect(doc.paths['/notify'].post).toBeDefined()
  })

  it('documents POST /notify/telegram/messages under "Telegram messages", with Bearer security and all responses', async () => {
    const post = (await document()).paths['/notify/telegram/messages'].post
    expect(post.tags).toEqual(['Telegram messages'])
    expect(post.security).toEqual([{ Bearer: [] }])
    expect(Object.keys(post.responses).sort()).toEqual(['200', '401', '422', '502'])
    const props = post.requestBody.content['application/json'].schema.properties
    expect(Object.keys(props).sort()).toEqual(['botToken', 'buttons', 'chatId', 'parseMode', 'photoUrl', 'text'])
    expect(props.parseMode.enum).toEqual(['HTML', 'MarkdownV2', 'plain'])
  })

  it('documents POST /notify/telegram/me under "Notify me", with Bearer security, botToken and all responses', async () => {
    const post = (await document()).paths['/notify/telegram/me'].post
    expect(post.tags).toEqual(['Notify me'])
    expect(post.security).toEqual([{ Bearer: [] }])
    expect(Object.keys(post.responses).sort()).toEqual(['200', '401', '422', '502', '503'])
    const props = post.requestBody.content['application/json'].schema.properties
    expect(Object.keys(props).sort()).toEqual(['botToken', 'buttons', 'parseMode', 'photoUrl', 'text'])
  })

  it('documents POST /notify/custom under its own tag, with Bearer security and all responses', async () => {
    const post = (await document()).paths['/notify/custom'].post
    expect(post.tags).toEqual(['Custom notification'])
    expect(post.security).toEqual([{ Bearer: [] }])
    expect(Object.keys(post.responses).sort()).toEqual(['200', '401', '422', '502'])
    expect(post.requestBody.content['application/json'].schema.properties.format.enum).toEqual(['plain', 'html'])
  })

  it.each([
    ['telegram', 'Telegram', true],
    ['slack', 'Slack', false],
    ['discord', 'Discord', false]
  ])('documents the %s endpoints with their own tag, Bearer security and the 503', async (p, tag, hasFormat) => {
    const paths = (await document()).paths
    for (const kind of ['build', 'custom']) {
      const post = paths[`/notify/${p}/${kind}`].post
      expect(post.tags).toEqual([tag])
      expect(post.security).toEqual([{ Bearer: [] }])
      expect(Object.keys(post.responses).sort()).toEqual(['200', '401', '422', '502', '503'])
      const props = post.requestBody.content['application/json'].schema.properties
      expect(props.platforms).toBeUndefined()
      if (kind === 'custom') expect('format' in props).toBe(hasFormat)
    }
  })

  it('generates the POST /notify body from the validation schema', async () => {
    const schema = (await document()).paths['/notify'].post.requestBody.content['application/json'].schema
    expect([...schema.required].sort()).toEqual(['branch', 'commit', 'repo', 'runUrl', 'status', 'workflow'])
    expect(schema.required).not.toContain('message')
    expect(schema.properties.status.enum).toEqual(['success', 'failure', 'cancelled'])
    expect(schema.properties.message.maxLength).toBe(1000)
  })

  it('requires the Bearer scheme on POST /notify only', async () => {
    const doc = await document()
    expect(doc.components.securitySchemes.Bearer).toMatchObject({ type: 'http', scheme: 'bearer' })
    expect(doc.paths['/notify'].post.security).toEqual([{ Bearer: [] }])
    expect(doc.paths['/health'].get.security).toBeUndefined()
    expect(doc.paths['/'].get.security).toBeUndefined()
  })

  it('documents the success and error envelopes', async () => {
    const post = (await document()).paths['/notify'].post
    expect(Object.keys(post.responses).sort()).toEqual(['200', '401', '422', '502'])
    const ok = post.responses['200'].content['application/json'].schema
    expect(Object.keys(ok.properties).sort()).toEqual(['data', 'message', 'success', 'timestamp'])
    const bad = post.responses['422'].content['application/json'].schema
    expect(Object.keys(bad.properties).sort()).toEqual(['error', 'success', 'timestamp'])
  })
})
