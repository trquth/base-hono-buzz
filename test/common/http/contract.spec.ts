import { OpenAPIHono, createRoute, z } from '@hono/zod-openapi'
import { HTTPException } from 'hono/http-exception'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp } from '../../../src/app.ts'
import { ErrorCode, err } from '../../../src/common/http/error-code.ts'
import { validationHook } from '../../../src/common/http/validation.ts'
import { InMemoryNotificationRepository } from '../../../src/common/testing/fakes.ts'

const app = () => createApp({ notifications: new InMemoryNotificationRepository() })

afterEach(() => vi.restoreAllMocks())

const isIso = (v: unknown) => typeof v === 'string' && new Date(v).toISOString() === v

describe('health', () => {
  it('GET /health answers the success envelope without credentials', async () => {
    const res = await app().request('/health')
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({
      success: true,
      data: { status: 'ok', version: expect.stringMatching(/^\d+\.\d+\.\d+/) },
      message: 'OK',
      timestamp: expect.any(String)
    })
  })

  it('GET / answers like GET /health', async () => {
    const a = app()
    const [root, health] = await Promise.all([a.request('/'), a.request('/health')])
    expect(root.status).toBe(health.status)
    expect(((await root.json()) as any).data).toEqual(((await health.json()) as any).data)
  })
})

describe('failure envelope', () => {
  it('turns a known error into its status and body, extras inside error, and logs nothing', async () => {
    const a = app()
    a.get('/boom', () => {
      throw err(502, ErrorCode.TELEGRAM_ERROR, 'Could not send the Telegram message.', { retryAfterSeconds: 30 })
    })
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const res = await a.request('/boom')
    expect(res.status).toBe(502)
    const body = (await res.json()) as { timestamp: string }
    expect(body).toEqual({
      success: false,
      error: { code: 'TELEGRAM_ERROR', message: 'Could not send the Telegram message.', retryAfterSeconds: 30 },
      timestamp: expect.any(String)
    })
    expect(isIso(body.timestamp)).toBe(true)
    expect(spy).not.toHaveBeenCalled()
  })

  it('sets Retry-After from retryAfterSeconds, and only then', async () => {
    const a = app()
    a.get('/limited', () => {
      throw err(502, ErrorCode.TELEGRAM_ERROR, 'x', { retryAfterSeconds: 30 })
    })
    a.get('/plain', () => {
      throw err(502, ErrorCode.TELEGRAM_ERROR, 'x')
    })
    expect((await a.request('/limited')).headers.get('Retry-After')).toBe('30')
    expect((await a.request('/plain')).headers.has('Retry-After')).toBe(false)
  })

  it('answers unknown routes with 404 NOT_FOUND', async () => {
    const res = await app().request('/nope')
    expect(res.status).toBe(404)
    expect(await res.json()).toEqual({
      success: false,
      error: { code: 'NOT_FOUND', message: 'Not found.' },
      timestamp: expect.any(String)
    })
  })

  it.each([
    [401, 'UNAUTHORIZED'],
    [403, 'FORBIDDEN'],
    [404, 'NOT_FOUND'],
    [409, 'UNPROCESSABLE'],
    [429, 'UNPROCESSABLE']
  ] as const)('maps an HTTP %i raised without a code to %s, keeping the status', async (status, code) => {
    const a = app()
    a.get('/x', () => {
      throw new HTTPException(status, { message: 'raw' })
    })
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const res = await a.request('/x')
    expect(res.status).toBe(status)
    expect(((await res.json()) as any).error.code).toBe(code)
    expect(spy).not.toHaveBeenCalled()
  })

  it('hides an HTTP 5xx raised without a code, without logging it', async () => {
    const a = app()
    a.get('/x', () => {
      throw new HTTPException(503, { message: 'upstream detail' })
    })
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const res = await a.request('/x')
    const text = await res.text()
    expect(res.status).toBe(503)
    expect(JSON.parse(text).error).toEqual({ code: 'INTERNAL_ERROR', message: 'Something went wrong.' })
    expect(text).not.toContain('upstream detail')
    expect(spy).not.toHaveBeenCalled()
  })

  it('hides unexpected errors and logs only those, with the stack', async () => {
    const a = app()
    a.get('/crash', () => {
      throw new Error('secret internal detail')
    })
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const res = await a.request('/crash')
    expect(res.status).toBe(500)
    const text = await res.text()
    expect(JSON.parse(text)).toEqual({
      success: false,
      error: { code: 'INTERNAL_ERROR', message: 'Something went wrong.' },
      timestamp: expect.any(String)
    })
    expect(text).not.toContain('secret internal detail')
    expect(spy).toHaveBeenCalledTimes(1)
    expect((spy.mock.calls[0]![0] as Error).stack).toContain('secret internal detail')
  })
})

describe('validation', () => {
  const withRoute = () => {
    const a = app()
    const route = createRoute({
      method: 'post',
      path: '/v',
      request: {
        body: {
          required: true,
          content: {
            'application/json': {
              schema: z.object({ status: z.enum(['a', 'b']), runUrl: z.url(), n: z.number().optional() })
            }
          }
        }
      },
      responses: { 200: { description: 'ok', content: { 'application/json': { schema: z.object({ ok: z.boolean() }) } } } }
    })
    // Same wiring as the real routes: each sub-app takes the shared defaultHook.
    a.route('/', new OpenAPIHono({ defaultHook: validationHook }).openapi(route, (c) => c.json({ ok: true }, 200)))
    return a
  }
  const post = (a: ReturnType<typeof withRoute>, body: string) =>
    a.request('/v', { method: 'POST', body, headers: { 'content-type': 'application/json' } })

  it('lists every invalid field as { field, issue }', async () => {
    const res = await post(withRoute(), JSON.stringify({ status: 'zzz', runUrl: 'nope' }))
    expect(res.status).toBe(422)
    const body = (await res.json()) as any
    expect(body.error.code).toBe('VALIDATION_ERROR')
    expect(body.error.details.map((d: any) => d.field).sort()).toEqual(['runUrl', 'status'])
    expect(body.error.details.every((d: any) => typeof d.issue === 'string')).toBe(true)
    expect(body.error.message).toBe(body.error.details[0].issue)
  })

  it('answers 422 VALIDATION_ERROR when the body is not JSON', async () => {
    const res = await post(withRoute(), '{not json')
    expect(res.status).toBe(422)
    expect(((await res.json()) as any).error.code).toBe('VALIDATION_ERROR')
  })

  it('passes a valid body through', async () => {
    const res = await post(withRoute(), JSON.stringify({ status: 'a', runUrl: 'https://x.dev' }))
    expect(res.status).toBe(200)
  })
})
