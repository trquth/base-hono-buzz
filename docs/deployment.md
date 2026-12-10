# Deployment

The Worker is named `buzz` (`cloudflare.config.ts`), so it is served at `https://buzz.<account-subdomain>.workers.dev`; the package and repository keep the name `base-hono-buzz`. Renaming the Worker deploys a new one: the old Worker keeps running until it is deleted in the dashboard, and the URL written in `.github/workflows/deploy.yml` (environment, `live_url`, `NOTIFY_URL`) and callers' `NOTIFY_URL` secrets must be updated.

## Bindings

Declared in `cloudflare.config.ts` under `worker.env`. Local values go in `.env` as `NAME=value` (copy `.env.example`).

| Name | Kind | Notes |
|---|---|---|
| `TELEGRAM_BOT_TOKEN` | `bindings.secret()` | from @BotFather |
| `TELEGRAM_CHAT_ID` | `bindings.secret()` | target chat or channel id; negative for groups |
| `SLACK_WEBHOOK_URL` | `bindings.secret()` | Slack incoming webhook (`https://hooks.slack.com/services/...`). A platform is optional: a value that is not a webhook URL on the platform's host (for example the placeholder `disabled`) turns it off. Declared as a required binding like the Swagger ones, so set it to something |
| `DISCORD_WEBHOOK_URL` | `bindings.secret()` | Discord webhook (`https://discord.com/api/webhooks/...`); same rules as Slack |
| `SWAGGER_ENABLED` | `bindings.secret()` | `true` turns on `/docs` and `/docs-json`; anything else keeps them 404. Keep `false` in production unless you need the docs. (A `bindings.text()` var cannot be changed per environment, so this is a secret.) |
| `SWAGGER_USER`, `SWAGGER_PASSWORD` | `bindings.secret()` | Basic auth for the docs on any non-local host (localhost needs no login). Required bindings, so set them (any value) even while the docs are off; use a strong password when enabled. |
| `NOTIFY_API_KEY` | `bindings.secret()` | shared with the GitHub Action; 32+ random characters (generate one with `pnpm generate:key`); an empty value rejects every protected request |

## Deploy with GitHub Actions

`.github/workflows/deploy.yml` deploys the Worker when a version tag is pushed (or by hand from the Actions tab, on main). It follows the Lexigram990 projects: three jobs.

1. `verify` ("Typecheck, test and build"): checks the tagged commit is on main, sets up pnpm (from `packageManager`) and Node (from `.nvmrc`), installs with `pnpm install --frozen-lockfile`, runs `pnpm typecheck`, `pnpm test` and `pnpm build`, and uploads the build output (`.cloudflare/output`, a hidden folder) as an artifact.
2. `deploy` ("Deploy to Cloudflare", environment `production`): downloads that build, runs "Check deploy secrets" (fails with an error naming each missing secret), dry-runs with `cf deploy --prebuilt --dry-run`, then deploys with `cf deploy --prebuilt --secrets-file .github/worker-secrets.env`, which uploads the Worker's secrets with the new version. What was tested is exactly what ships.
3. `notify`: calls `notify.yml` with the result and the failed stage, which posts to `POST /notify/telegram/build` on `https://buzz.tranquthien.workers.dev` with `BUZZ_NOTIFY_API_KEY`; it never fails the run.

Only GitHub's `actions/*` and `pnpm/action-setup` are used, none of them gets a secret, and the Cloudflare credentials and Worker secrets reach only the secrets check and the deploy step.

**Worker secrets come from GitHub.** Every deploy uploads them, so the first deploy creates the Worker with them and GitHub is the one place to set them. `.github/worker-secrets.env` names the keys and holds no value; `cf` uploads only those keys and takes each value from the deploy step's environment, which maps the repository secret `BUZZ_<NAME>` to `<NAME>`. A value changed by hand on the Worker (`cf workers secrets update`) is replaced at the next deploy, so change the GitHub secret instead, then release or re-run the deploy. A new `bindings.secret()` in `cloudflare.config.ts` needs a line in that file, a `BUZZ_` secret and the two `env:` entries (`test/workflow/deploy.spec.ts` fails until they match).

**One-time setup**

1. Create a Cloudflare API token with the **Edit Cloudflare Workers** permission, scoped to this account only (dashboard → Manage account → Account API tokens).
2. Add these repository secrets (Settings → Secrets and variables → Actions → New repository secret). All ten are required; the deploy stops before shipping and names any that is missing.

   | Repository secret | Becomes | Value |
   |---|---|---|
   | `BUZZ_CLOUDFLARE_API_TOKEN` | `CLOUDFLARE_API_TOKEN` (read by `cf`) | the token from step 1 |
   | `BUZZ_CLOUDFLARE_ACCOUNT_ID` | `CLOUDFLARE_ACCOUNT_ID` (read by `cf`) | your account id |
   | `BUZZ_TELEGRAM_BOT_TOKEN` | Worker secret `TELEGRAM_BOT_TOKEN` | from @BotFather |
   | `BUZZ_TELEGRAM_CHAT_ID` | `TELEGRAM_CHAT_ID` | target chat id |
   | `BUZZ_SLACK_WEBHOOK_URL` | `SLACK_WEBHOOK_URL` | the webhook, or `disabled` |
   | `BUZZ_DISCORD_WEBHOOK_URL` | `DISCORD_WEBHOOK_URL` | the webhook, or `disabled` |
   | `BUZZ_NOTIFY_API_KEY` | `NOTIFY_API_KEY` | `pnpm generate:key` |
   | `BUZZ_SWAGGER_ENABLED` | `SWAGGER_ENABLED` | `false` (or `true`) |
   | `BUZZ_SWAGGER_USER`, `BUZZ_SWAGGER_PASSWORD` | `SWAGGER_USER`, `SWAGGER_PASSWORD` | any value; a strong password if the docs are on |

3. Push a version tag (`pnpm release`) or run the workflow by hand: the first deploy creates the Worker with its secrets. No local deploy is needed.
4. Optional: to require an approval before each deploy, add required reviewers to the `production` environment (Settings → Environments); the workflow needs no change.

**Release**

```bash
pnpm release              # checks, asks y/N, bumps package.json, commits, tags, pushes main and the tag
pnpm release minor        # patch | minor | major | x.y.z | current
pnpm release --dry-run    # rehearsal: runs the checks, changes nothing
```

`pnpm release` (`scripts/release.sh`) works only from an up-to-date, clean `main`, refuses a tag that exists or a version that does not go up, and pushes `main` and the tag in one atomic push; if the push fails it removes the local tag and release commit. Run `pnpm release --help` for the options, or use `pnpm manage` and pick `release-dry` or `release`.

Without the script, the same thing by hand (the tag must be on main):

```bash
git checkout main && git pull
git tag v1.0.0
git push origin v1.0.0
```

Only tags like `v1.2.3` deploy (`vtest`, `v1.2` and `v1.2.3-rc` do not), and a tag on a commit that is not on main fails before anything is deployed. A manual run (Actions → Deploy to Cloudflare → Run workflow) deploys the current main. Deploys never overlap.

## Steps

1. `pnpm install --frozen-lockfile`
2. `pnpm typecheck && pnpm build`
3. Deploys go through GitHub Actions (above), which also uploads the Worker's secrets. `pnpm run deploy` (`cf deploy`) still works from a machine for an existing Worker, but the next workflow deploy replaces its secrets with the GitHub ones.

## GitHub

`.github/workflows/notify.yml` posts to `POST /notify/telegram/build` and takes the secrets `NOTIFY_URL` (the Worker URL, `https://buzz.tranquthien.workers.dev`, no trailing path) and `NOTIFY_API_KEY` (the Worker's key, `BUZZ_NOTIFY_API_KEY` here). This repository's deploy passes them itself; another repository that calls it sets both as its own secrets and passes them explicitly or with `secrets: inherit`. Rotating the key: change `BUZZ_NOTIFY_API_KEY`, deploy, then update the callers' `NOTIFY_API_KEY`. See [architecture.md](architecture.md) for the caller snippet.
