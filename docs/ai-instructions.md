# AI instructions

- Read [architecture.md](architecture.md) and [coding-standards.md](coding-standards.md) before changing code; stack rules (`cf` CLI, no wrangler config, bindings) are in [AGENTS.md](../AGENTS.md).
- **Never log, store or echo a secret**: `TELEGRAM_BOT_TOKEN`, `NOTIFY_API_KEY`, the chat id, `SWAGGER_USER` and `SWAGGER_PASSWORD`. Local values live in `.env` (gitignored); GitHub Action values in repository secrets. Error messages and test snapshots must not contain them, and Telegram URLs (which embed the bot token) are never logged: outbound calls go through `httpRequest`, which keeps no URL in its errors.
- Secrets are `bindings.secret()` in `cloudflare.config.ts`; non-sensitive config is `bindings.text()`. After editing it, run `pnpm typecheck` to regenerate `Env`.
- Do not create Cloudflare resources (KV, D1, R2) or set IDs unless asked. Do not start `pnpm start:dev` to verify work; use `pnpm exec hono request` or `app.request` in tests.
- Follow the repository-service pattern ([architecture.md](architecture.md)). A new repository method is implemented in both the real class (`TelegramNotificationRepository`) and the in-memory fake (`src/common/testing/fakes.ts`).
- A message built as Telegram HTML (`{ html: true }`) escapes every caller-supplied value; the only tags are the ones the service writes itself.
- Every new failure case gets an `ErrorCode` and a test. A bug fix comes with a test that fails without the fix.
- Features go through OpenSpec ([openspec.md](openspec.md)): propose, user confirms, apply, user reviews, archive. Stop for review after each applied change.
- List every planned change and wait for the user's confirmation before editing.
- Update `docs/` and `README.md` in the same task when behaviour, setup, routes, bindings or secrets change.
- Done means `pnpm typecheck && pnpm build && pnpm test` pass.
