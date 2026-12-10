import { describe, expect, it } from 'vitest'
import { createApp } from '../../src/app.ts'
import { InMemoryNotificationRepository } from '../../src/common/testing/fakes.ts'

const app = () => createApp({ notifiers: [new InMemoryNotificationRepository()] })
const PUBLIC = 'https://notifier.example.com'

describe('favicon routes', () => {
  it.each(['/favicon.svg', '/favicon.ico'])('serves the icon on %s without credentials', async (path) => {
    const res = await app().request(PUBLIC + path, {}, {} as Env)
    expect(res.status).toBe(200)
    expect(res.headers.get('Content-Type')).toBe('image/svg+xml')
    expect((await res.text()).startsWith('<svg')).toBe(true)
  })

  it('serves the same icon on both paths', async () => {
    const [svg, ico] = await Promise.all(['/favicon.svg', '/favicon.ico'].map((p) => app().request(PUBLIC + p, {}, {} as Env)))
    expect(await ico.text()).toBe(await svg.text())
  })

  it('is cached for a day', async () => {
    const res = await app().request(PUBLIC + '/favicon.svg', {}, {} as Env)
    expect(res.headers.get('Cache-Control')).toBe('public, max-age=86400')
  })

  it('carries no C2PA metadata', async () => {
    const body = await (await app().request(PUBLIC + '/favicon.svg', {}, {} as Env)).text()
    expect(body).not.toContain('<metadata')
    expect(body).not.toContain('c2pa')
  })

  it('is left out of the OpenAPI document', async () => {
    const res = await app().request('/docs-json', {}, { SWAGGER_ENABLED: 'true' } as unknown as Env)
    expect(res.status).toBe(200)
    const doc = (await res.json()) as { paths: Record<string, unknown> }
    expect(Object.keys(doc.paths)).not.toContain('/favicon.svg')
    expect(Object.keys(doc.paths)).not.toContain('/favicon.ico')
  })
})

describe('Swagger UI page', () => {
  it("uses Swagger's default icon, not the app icon", async () => {
    const res = await app().request('/docs', {}, { SWAGGER_ENABLED: 'true' } as unknown as Env)
    expect(res.status).toBe(200)
    const html = await res.text()
    expect(html).toContain('href="https://cdn.jsdelivr.net/npm/swagger-ui-dist/favicon-32x32.png"')
    expect(html).toContain('href="https://cdn.jsdelivr.net/npm/swagger-ui-dist/favicon-16x16.png"')
    expect(html).not.toContain('/favicon.svg')
    expect(html).toContain('id="swagger-ui"')
  })
})
