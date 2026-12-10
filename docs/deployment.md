# Deployment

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
2. `deploy` ("Deploy to Cloudflare", environment `production`): downloads that build, runs "Check Cloudflare secrets" (fails with an error naming each missing secret), dry-runs with `cf deploy --prebuilt --dry-run`, then deploys with `cf deploy --prebuilt`. What was tested is exactly what ships.
3. `notify`: calls `notify.yml` with the result and the failed stage; it never fails the run.

Only GitHub's `actions/*` and `pnpm/action-setup` are used, none of them gets a secret, and the Cloudflare credentials reach only the secrets check and the deploy step.

**One-time setup**

1. Create a Cloudflare API token with the **Edit Cloudflare Workers** permission, scoped to this account only (dashboard → Manage account → Account API tokens).
2. Add the repository secrets `BUZZ_CLOUDFLARE_API_TOKEN` (that token) and `BUZZ_CLOUDFLARE_ACCOUNT_ID` (your account id): Settings → Secrets and variables → Actions. The workflow passes them to `cf` as `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`, the names it reads.
3. Set the Worker's own secrets once with the `cf` CLI, for example `pnpm exec cf workers secrets update TELEGRAM_BOT_TOKEN`: `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`, `NOTIFY_API_KEY`, `SLACK_WEBHOOK_URL`, `DISCORD_WEBHOOK_URL`, `SWAGGER_ENABLED`, `SWAGGER_USER`, `SWAGGER_PASSWORD`. The workflow never reads or changes them, so no chat token or webhook URL lives in GitHub. Do this before the first deploy. Use `pnpm exec cf cli search "<task>"` to find the exact command.
4. Optional: to get the result in your chats, add the secrets `NOTIFY_URL` and `NOTIFY_API_KEY` and the repository variable `WORKER_URL` (the deployed URL, also linked from the `production` deployment). To require an approval before each deploy, add required reviewers to the `production` environment (Settings → Environments); the workflow needs no change.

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
3. `pnpm run deploy` (`cf deploy`). Set the production secrets with the `cf` CLI (`pnpm exec cf --help`, then `cf cli search`).

## GitHub

Repository (or organization) secrets used by `.github/workflows/notify.yml`: `NOTIFY_URL` (the deployed Worker URL, no trailing path) and `NOTIFY_API_KEY` (same value as the Worker secret). Callers must pass both, explicitly or with `secrets: inherit`. Rotate the Worker secret and the GitHub secret together. See [architecture.md](architecture.md) for the caller snippet.
