/// <reference types="node" />
import { existsSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { parse } from 'yaml'

const raw = readFileSync('.github/workflows/deploy.yml', 'utf8')
const workflow = parse(raw)
const { verify, deploy, notify } = workflow.jobs
const verifySteps: any[] = verify.steps
const deploySteps: any[] = deploy.steps
const allSteps = [...verifySteps, ...deploySteps]
const runOf = (s: any): string => s.run ?? ''
const indexIn = (steps: any[], needle: string) => steps.findIndex((s) => runOf(s).includes(needle))
// The Worker's secrets, as declared in cloudflare.config.ts; each deploy uploads them from GitHub.
const WORKER_SECRETS = [...readFileSync('cloudflare.config.ts', 'utf8').matchAll(/(\w+): bindings\.secret\(\)/g)].map((m) => m[1])
const DEPLOY_SECRETS = ['CLOUDFLARE_API_TOKEN', 'CLOUDFLARE_ACCOUNT_ID', ...WORKER_SECRETS]
const SECRETS_FILE = '.github/worker-secrets.env'
const DEPLOY_COMMAND = `pnpm exec cf deploy --prebuilt --secrets-file ${SECRETS_FILE}`
const CHECK_STEP = 'Check deploy secrets'
const WORKER_URL = 'https://buzz.tranquthien.workers.dev'
const IF_TAG_OR_MAIN = "github.ref == 'refs/heads/main' || startsWith(github.ref, 'refs/tags/')"

describe('deploy workflow: triggers', () => {
  it('runs only on a version tag and by hand', () => {
    expect(Object.keys(workflow.on).sort()).toEqual(['push', 'workflow_dispatch'])
    expect(Object.keys(workflow.on.push)).toEqual(['tags'])
    expect(workflow.on.push.tags).toEqual(['v[0-9]+.[0-9]+.[0-9]+'])
  })

  it('the tag pattern accepts v1.2.3 and rejects vtest, v1.2 and v1.2.3-rc', () => {
    // GitHub's filter pattern: [0-9] and + behave like the regex below, anchored on the whole tag.
    const re = new RegExp(`^${workflow.on.push.tags[0]}$`)
    expect(re.test('v1.2.3')).toBe(true)
    expect(re.test('v10.20.30')).toBe(true)
    for (const bad of ['vtest', 'v1.2', 'v1.2.3-rc', '1.2.3', 'v1.2.3.4']) expect(re.test(bad)).toBe(false)
  })

  it('deploys manual runs only from main, and tag runs from tags', () => {
    expect(verify.if).toBe(IF_TAG_OR_MAIN)
  })

  it('never runs two deploys at once and does not cancel a running one', () => {
    expect(workflow.concurrency).toEqual({ group: 'cloudflare-deploy', 'cancel-in-progress': false })
  })
})

describe('deploy workflow: jobs', () => {
  it('has verify, deploy and notify, in that order', () => {
    expect(Object.keys(workflow.jobs)).toEqual(['verify', 'deploy', 'notify'])
    expect(verify.needs).toBeUndefined()
    expect(deploy.needs).toBe('verify')
    expect(notify.needs).toEqual(['verify', 'deploy'])
  })

  it('verify installs with a frozen lockfile, then type checks, tests and builds', () => {
    const order = [
      indexIn(verifySteps, 'pnpm install --frozen-lockfile'),
      indexIn(verifySteps, 'pnpm typecheck'),
      indexIn(verifySteps, 'pnpm test'),
      indexIn(verifySteps, 'pnpm build')
    ]
    expect(order.every((i) => i >= 0)).toBe(true)
    expect([...order].sort((a, b) => a - b)).toEqual(order)
  })

  it('verify hands the build to deploy as an artifact, hidden folder included', () => {
    const up = verifySteps.at(-1)
    expect(up.uses).toMatch(/^actions\/upload-artifact@/)
    expect(up.with.path).toBe('.cloudflare/output')
    expect(up.with['include-hidden-files']).toBe(true)
    expect(up.with['if-no-files-found']).toBe('error')
    const down = deploySteps.find((s) => s.uses?.startsWith('actions/download-artifact'))
    expect(down.with.name).toBe(up.with.name)
    expect(down.with.path).toBe(up.with.path)
  })

  it('deploy runs in the production environment, linked to the Worker', () => {
    expect(deploy.environment).toEqual({ name: 'production', url: WORKER_URL })
  })

  it('deploy installs, downloads the build, checks secrets, dry-runs, then deploys last', () => {
    const order = [
      indexIn(deploySteps, 'pnpm install --frozen-lockfile'),
      deploySteps.findIndex((s) => s.uses?.startsWith('actions/download-artifact')),
      deploySteps.findIndex((s) => s.name === CHECK_STEP),
      indexIn(deploySteps, 'cf deploy --prebuilt --dry-run'),
      deploySteps.findIndex((s) => runOf(s) === DEPLOY_COMMAND)
    ]
    expect(order.every((i) => i >= 0)).toBe(true)
    expect([...order].sort((a, b) => a - b)).toEqual(order)
    expect(order.at(-1)).toBe(deploySteps.length - 1)
  })

  it('the secrets check names each missing secret and fails', () => {
    const step = deploySteps.find((s) => s.name === CHECK_STEP)
    // Every deploy secret, named as the GitHub secret to add (BUZZ_ prefix), not as the env var cf reads.
    expect(WORKER_SECRETS.length).toBe(8)
    for (const name of DEPLOY_SECRETS) {
      expect(runOf(step)).toContain(`[ -n "$${name}" ] || missing="$missing BUZZ_${name}"`)
    }
    expect(runOf(step)).toContain('::error')
    expect(runOf(step)).toContain('exit 1')
  })

  it('both jobs set up pnpm from packageManager and Node from .nvmrc', () => {
    for (const steps of [verifySteps, deploySteps]) {
      const pnpm = steps.find((s) => s.uses?.startsWith('pnpm/action-setup'))
      expect(pnpm).toBeDefined()
      expect(pnpm.with).toBeUndefined() // version comes from packageManager
      const node = steps.find((s) => s.uses?.startsWith('actions/setup-node'))
      expect(node.with['node-version-file']).toBe('.nvmrc')
      expect(node.with.cache).toBe('pnpm')
    }
    expect(existsSync('.nvmrc')).toBe(true)
    expect(readFileSync('.nvmrc', 'utf8').trim()).toMatch(/^\d+$/)
  })
})

describe('deploy workflow: safety', () => {
  it('has read-only permissions and timeouts', () => {
    expect(workflow.permissions).toEqual({ contents: 'read' })
    for (const job of [verify, deploy]) expect(job['timeout-minutes']).toBeLessThanOrEqual(30)
  })

  it('checks the tagged commit is on main, for tag runs only', () => {
    const step = verifySteps.find((s) => runOf(s).includes('merge-base --is-ancestor'))
    expect(step).toBeDefined()
    expect(step.if).toBe("startsWith(github.ref, 'refs/tags/')")
    expect(runOf(step)).toContain('origin/main')
    expect(verifySteps.find((s) => s.uses?.startsWith('actions/checkout')).with['fetch-depth']).toBe(0)
  })

  it('only uses GitHub-owned actions and pnpm/action-setup, none of them given a secret', () => {
    for (const s of allSteps.filter((s) => s.uses)) {
      expect(s.uses).toMatch(/^(actions\/|pnpm\/action-setup@)/)
      expect(JSON.stringify(s)).not.toContain('secrets.')
    }
  })

  it('gives the deploy secrets only to the secrets check and the deploy step', () => {
    const withSecrets = allSteps.filter((s) => JSON.stringify(s.env ?? {}).includes('secrets.'))
    expect(withSecrets.map((s) => s.name)).toEqual([CHECK_STEP, 'Deploy to Cloudflare'])
    for (const s of withSecrets) {
      expect(Object.keys(s.env).sort()).toEqual([...DEPLOY_SECRETS].sort())
      // cf and the Worker read the plain names; the repository secrets carry the BUZZ_ prefix.
      for (const name of DEPLOY_SECRETS) expect(s.env[name]).toBe(`\${{ secrets.BUZZ_${name} }}`)
    }
    expect(verify.env).not.toHaveProperty('CLOUDFLARE_API_TOKEN')
    expect(withSecrets.at(-1).run).toBe(DEPLOY_COMMAND)
  })

  it('uploads the Worker secrets with each deploy from a file that names them and holds no value', () => {
    const lines = readFileSync(SECRETS_FILE, 'utf8')
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l && !l.startsWith('#'))
    // cf deploy --secrets-file: only declared keys are uploaded, and the environment overrides the file's values.
    expect(lines).toEqual(WORKER_SECRETS.map((name) => `${name}=`))
    expect(raw).not.toMatch(/>>?\s*\S*worker-secrets/) // no step writes values into it
  })

  it('never writes a secret into a command or prints the environment', () => {
    for (const s of allSteps) expect(runOf(s)).not.toMatch(/\$\{\{\s*secrets\./)
    expect(raw).not.toMatch(/set -x|printenv|^\s*(run:\s*)?env\s*$|echo .*\$\{?CLOUDFLARE_API/m)
  })

  it('never sets Worker secrets one by one or prints them', () => {
    expect(raw).not.toContain('workers secrets')
    expect(raw).not.toMatch(/echo .*\$\{?(TELEGRAM|SLACK|DISCORD|NOTIFY|SWAGGER)_/)
  })

  it('uses the cf CLI, not wrangler', () => {
    expect(raw.toLowerCase()).not.toContain('wrangler')
  })

  it('has no continue-on-error, so a failing check stops the deploy', () => {
    for (const s of allSteps) expect(s['continue-on-error']).toBeUndefined()
    for (const job of [verify, deploy]) expect(job['continue-on-error']).toBeUndefined()
  })

  it('turns cf telemetry off in both jobs', () => {
    expect(verify.env.CF_SEND_TELEMETRY).toBe('false')
    expect(deploy.env.CF_SEND_TELEMETRY).toBe('false')
  })
})

describe('deploy workflow: report', () => {
  it('reports through notify.yml after both jobs, whatever their result', () => {
    expect(notify.if).toBe('${{ always() }}')
    expect(notify.uses).toBe('./.github/workflows/notify.yml')
    expect(notify.with.live_url).toBe(WORKER_URL)
    expect(raw).not.toContain('vars.WORKER_URL')
  })

  it('status is failure if any job failed, success only when the deploy succeeded', () => {
    expect(notify.with.status).toBe(
      "${{ contains(needs.*.result, 'failure') && 'failure' || (needs.deploy.result == 'success' && 'success' || 'cancelled') }}"
    )
  })

  it('names the stage that failed', () => {
    expect(notify.with.failed_stage).toBe(
      "${{ needs.verify.result == 'success' && 'Deploy to Cloudflare' || 'Typecheck, test and build' }}"
    )
  })

  it('passes only the notifier secrets', () => {
    expect(Object.keys(notify.secrets).sort()).toEqual(['NOTIFY_API_KEY', 'NOTIFY_URL'])
    // The Worker this workflow deploys, called with the key it was deployed with.
    expect(notify.secrets.NOTIFY_URL).toBe(`\${{ '${WORKER_URL}' }}`)
    expect(notify.secrets.NOTIFY_API_KEY).toBe('${{ secrets.BUZZ_NOTIFY_API_KEY }}')
  })

  it('the called workflow exists and takes the inputs used here', () => {
    const called = parse(readFileSync('.github/workflows/notify.yml', 'utf8'))
    for (const input of Object.keys(notify.with)) expect(called.on.workflow_call.inputs).toHaveProperty(input)
  })

  it('notify.yml understands the status values this workflow can send', () => {
    const called = readFileSync('.github/workflows/notify.yml', 'utf8')
    for (const status of ['success', 'failure', 'cancelled']) expect(called).toContain(status)
  })
})

describe('package.json', () => {
  const pkg = JSON.parse(readFileSync('package.json', 'utf8'))

  it('pins pnpm, which pnpm/action-setup reads', () => {
    expect(pkg.packageManager).toMatch(/^pnpm@\d+\.\d+\.\d+$/)
  })

  it('has the release and manage scripts', () => {
    expect(pkg.scripts.release).toBe('bash scripts/release.sh')
    expect(pkg.scripts.manage).toBe('bash scripts/manage.sh')
  })
})
