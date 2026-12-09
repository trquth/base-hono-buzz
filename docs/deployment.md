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

## Steps

1. `pnpm install --frozen-lockfile`
2. `pnpm typecheck && pnpm build`
3. `pnpm run deploy` (`cf deploy`). Set the production secrets with the `cf` CLI (`pnpm exec cf --help`, then `cf cli search`).

## GitHub

Repository (or organization) secrets used by `.github/workflows/notify.yml`: `NOTIFY_URL` (the deployed Worker URL, no trailing path) and `NOTIFY_API_KEY` (same value as the Worker secret). Callers must pass both, explicitly or with `secrets: inherit`. Rotate the Worker secret and the GitHub secret together. See [architecture.md](architecture.md) for the caller snippet.
