# Deployment

## Bindings

Declared in `cloudflare.config.ts` under `worker.env`. Local values go in `.dev.vars` as `NAME=value`.

| Name | Kind | Notes |
|---|---|---|
| `TELEGRAM_BOT_TOKEN` | `bindings.secret()` | from @BotFather |
| `TELEGRAM_CHAT_ID` | `bindings.secret()` or `bindings.text()` | target chat or channel id; negative for groups |
| `NOTIFY_API_KEY` | `bindings.secret()` | shared with the GitHub Action; 32+ random characters |

## Steps

1. `pnpm install --frozen-lockfile`
2. `pnpm typecheck && pnpm build`
3. `pnpm run deploy` (`cf deploy`). Set the production secrets with the `cf` CLI (`pnpm exec cf --help`, then `cf cli search`).

## GitHub

Repository secrets used by the workflow: `NOTIFY_URL` (the deployed Worker URL) and `NOTIFY_API_KEY` (same value as the Worker secret). Rotate both sides together.
