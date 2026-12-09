# AI instructions

- Read [architecture.md](architecture.md) and [coding-standards.md](coding-standards.md) before changing code; stack rules (`cf` CLI, no wrangler config, bindings) are in [AGENTS.md](../AGENTS.md).
- **Never log, store or echo a secret**: `TELEGRAM_BOT_TOKEN`, `NOTIFY_API_KEY`, the chat id. Local values live in `.dev.vars` (gitignored); GitHub Action values in repository secrets. Error messages and test snapshots must not contain them, and Telegram URLs (which embed the bot token) are never logged.
- Secrets are `bindings.secret()` in `cloudflare.config.ts`; non-sensitive config is `bindings.text()`. After editing it, run `pnpm typecheck` to regenerate `Env`.
- Do not create Cloudflare resources (KV, D1, R2) or set IDs unless asked. Do not start `pnpm dev` to verify work; use `pnpm exec hono request` or `app.request` in tests.
- Every new failure case gets an `ErrorCode` and a test. A bug fix comes with a test that fails without the fix.
- List every planned change and wait for the user's confirmation before editing.
- Update `docs/` and `README.md` in the same task when behaviour, setup, routes, bindings or secrets change.
- Done means `pnpm typecheck && pnpm build` pass (and `pnpm test` once it exists).
