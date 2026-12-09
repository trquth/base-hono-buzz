/// <reference types="node" />
import { spawn } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { createServer, type IncomingMessage, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterEach, describe, expect, it } from 'vitest'
import { parse } from 'yaml'

const workflow = parse(readFileSync('.github/workflows/notify.yml', 'utf8'))
const step = workflow.jobs.notify.steps[0]
const script: string = step.run

const KEY = 'workflow-secret-key-0123456789'

type Seen = { method?: string; url?: string; headers: IncomingMessage['headers']; body: string }
const servers: Server[] = []
afterEach(async () => {
  await Promise.all(servers.splice(0).map((s) => new Promise<void>((r) => s.close(() => r()))))
})

async function stub(status: number, reply = '{"success":true,"data":{"sent":true}}') {
  const seen: Seen[] = []
  const server = createServer((req, res) => {
    let body = ''
    req.on('data', (c) => (body += c))
    req.on('end', () => {
      seen.push({ method: req.method, url: req.url, headers: req.headers, body })
      res.writeHead(status, { 'content-type': 'application/json' }).end(reply)
    })
  })
  servers.push(server)
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r))
  return { seen, url: `http://127.0.0.1:${(server.address() as AddressInfo).port}` }
}

type Result = { status: number | null; stdout: string; stderr: string }

// Async on purpose: the stub server lives in this process, so a blocking spawn would deadlock it.
function run(url: string, extra: Record<string, string> = {}): Promise<Result> {
  return new Promise((resolve) => {
    const child = spawn('bash', ['-c', script], {
      env: {
        PATH: process.env.PATH,
        NOTIFY_URL: url,
        NOTIFY_API_KEY: KEY,
        NOTIFY_STATUS: 'success',
        NOTIFY_MESSAGE: '',
        NOTIFY_PROJECT: '',
        NOTIFY_FAILED_STAGE: '',
        NOTIFY_LIVE_URL: '',
        NOTIFY_PLATFORMS: '',
        ACTOR: '',
        REPO: 'acme/app',
        BRANCH: 'main',
        COMMIT: '0123456789abcdef',
        WORKFLOW: 'CI',
        RUN_URL: 'https://github.com/acme/app/actions/runs/1',
        ...extra
      }
    })
    let stdout = ''
    let stderr = ''
    child.stdout.on('data', (d) => (stdout += d))
    child.stderr.on('data', (d) => (stderr += d))
    child.on('close', (status) => resolve({ status, stdout, stderr }))
  })
}

describe('notify.yml structure', () => {
  it('is a reusable workflow with the specified inputs and secrets', () => {
    expect(Object.keys(workflow.on)).toEqual(['workflow_call'])
    expect(workflow.on.workflow_call.inputs.status.required).toBe(true)
    expect(workflow.on.workflow_call.inputs.message.required).toBe(false)
    expect(workflow.on.workflow_call.secrets.NOTIFY_URL.required).toBe(true)
    expect(workflow.on.workflow_call.secrets.NOTIFY_API_KEY.required).toBe(true)
  })

  it('needs no token scopes and never fails the run', () => {
    expect(workflow.permissions).toEqual({})
    expect(workflow.jobs.notify['continue-on-error']).toBe(true)
  })

  it('passes values through env, never interpolated into the script', () => {
    expect(script).not.toContain('${{')
    expect(step.env.NOTIFY_API_KEY).toBe('${{ secrets.NOTIFY_API_KEY }}')
    expect(step.env.RUN_URL).toBe('${{ github.server_url }}/${{ github.repository }}/actions/runs/${{ github.run_id }}')
  })
})

describe('notify step', () => {
  it('posts the run context to <NOTIFY_URL>/notify with the bearer key', async () => {
    const { seen, url } = await stub(200)
    const r = await run(url + '/')
    expect(r.status).toBe(0)
    expect(seen).toHaveLength(1)
    expect(seen[0]!.method).toBe('POST')
    expect(seen[0]!.url).toBe('/notify')
    expect(seen[0]!.headers.authorization).toBe(`Bearer ${KEY}`)
    expect(JSON.parse(seen[0]!.body)).toEqual({
      status: 'success',
      repo: 'acme/app',
      branch: 'main',
      commit: '0123456789abcdef',
      workflow: 'CI',
      runUrl: 'https://github.com/acme/app/actions/runs/1'
    })
    expect(r.stdout).toContain('HTTP 200')
  })

  it('adds the optional project details and the actor when given', async () => {
    const { seen, url } = await stub(200)
    await run(url, {
      NOTIFY_PROJECT: 'Lexigram990',
      NOTIFY_FAILED_STAGE: 'Build and test',
      NOTIFY_LIVE_URL: 'https://app.example.com',
      ACTOR: 'dev'
    })
    expect(JSON.parse(seen[0]!.body)).toMatchObject({
      project: 'Lexigram990',
      failedStage: 'Build and test',
      liveUrl: 'https://app.example.com',
      actor: 'dev'
    })
  })

  it('omits the optional fields when they are empty', async () => {
    const { seen, url } = await stub(200)
    await run(url, { ACTOR: 'dev' })
    const body = JSON.parse(seen[0]!.body)
    expect(body.actor).toBe('dev')
    for (const key of ['project', 'failedStage', 'liveUrl', 'message']) expect(body).not.toHaveProperty(key)
  })

  it('keeps special characters in the new values as valid JSON', async () => {
    const { seen, url } = await stub(200)
    const stage = 'Build "and"\ test\nnext $(echo pwned)'
    await run(url, { NOTIFY_FAILED_STAGE: stage, NOTIFY_PROJECT: 'My `App`', ACTOR: 'dev"x' })
    expect(JSON.parse(seen[0]!.body)).toMatchObject({ failedStage: stage, project: 'My `App`', actor: 'dev"x' })
  })

  it.each([
    ['telegram,slack', ['telegram', 'slack']],
    [' slack , discord ,', ['slack', 'discord']],
    ['discord', ['discord']]
  ])('sends the platforms %j as an array', async (value, expected) => {
    const { seen, url } = await stub(200)
    await run(url, { NOTIFY_PLATFORMS: value })
    expect(JSON.parse(seen[0]!.body).platforms).toEqual(expected)
  })

  it.each(['', '  ', ',,'])('omits platforms when the input is %j', async (value) => {
    const { seen, url } = await stub(200)
    await run(url, { NOTIFY_PLATFORMS: value })
    expect(JSON.parse(seen[0]!.body)).not.toHaveProperty('platforms')
  })

  it('declares the optional inputs as not required', () => {
    const inputs = workflow.on.workflow_call.inputs
    for (const name of ['project', 'failed_stage', 'live_url', 'platforms']) {
      expect(inputs[name].required).toBe(false)
      expect(inputs[name].type).toBe('string')
    }
    expect(step.env.ACTOR).toBe('${{ github.actor }}')
  })

  it('adds the optional message and maps skipped to cancelled', async () => {
    const { seen, url } = await stub(200)
    await run(url, { NOTIFY_STATUS: 'skipped', NOTIFY_MESSAGE: 'Deployed to staging' })
    expect(JSON.parse(seen[0]!.body)).toMatchObject({ status: 'cancelled', message: 'Deployed to staging' })
  })

  it('sends a failure report', async () => {
    const { seen, url } = await stub(200)
    await run(url, { NOTIFY_STATUS: 'failure' })
    expect(JSON.parse(seen[0]!.body).status).toBe('failure')
  })

  it('keeps quotes, backslashes and newlines in values as valid JSON', async () => {
    const { seen, url } = await stub(200)
    const branch = 'fix/"quoted" \\ back\nslash'
    const message = 'line1\nline2 "x" $(echo pwned) `id`'
    await run(url, { BRANCH: branch, NOTIFY_MESSAGE: message })
    const body = JSON.parse(seen[0]!.body)
    expect(body.branch).toBe(branch)
    expect(body.message).toBe(message)
  })

  it('exits 0 and logs status and body on a non-2xx response', async () => {
    const { url } = await stub(502, '{"success":false,"error":{"code":"TELEGRAM_ERROR"}}')
    const r = await run(url)
    expect(r.status).toBe(0)
    expect(r.stdout).toContain('HTTP 502')
    expect(r.stdout).toContain('TELEGRAM_ERROR')
  })

  it('exits 0 when the notifier is unreachable', async () => {
    const r = await run('http://127.0.0.1:1')
    expect(r.status).toBe(0)
    expect(r.stdout).toContain('HTTP 000')
  })

  it('exits 0 and skips when a secret is missing', async () => {
    expect((await run('')).status).toBe(0)
    expect((await run('http://127.0.0.1:1', { NOTIFY_API_KEY: '' })).stdout).toContain('skipping')
  })

  it('never prints the key or the URL, and keeps the key off the command line', async () => {
    for (const reply of [
      await run((await stub(200)).url),
      await run((await stub(401, '{"success":false}')).url),
      await run('http://127.0.0.1:1')
    ]) {
      const out = reply.stdout + reply.stderr
      expect(out).not.toContain(KEY)
      expect(out).not.toContain('127.0.0.1')
    }
    expect(script).not.toMatch(/-H\s+["']?Authorization/i)
    expect(script).not.toMatch(/--header\s+["']?Authorization/i)
  })
})
