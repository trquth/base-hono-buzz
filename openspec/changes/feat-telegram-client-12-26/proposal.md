# Proposal

## Why

The notifier has no way to talk to Telegram yet. Every later piece (the `POST /notify` route and the GitHub Action) needs one tested place that sends a message through the Bot API, so the bot token, escaping, length limit and error handling are written once and never repeated in routes.

## What Changes

- Add a Telegram Bot API client in `src/lib/telegram.ts` with a `sendMessage` function built on `fetch`.
- Add the shared `ErrorCode` list and the `err(status, code, message, extra?)` helper in `src/lib/error-code.ts`, with `TELEGRAM_ERROR` as the first code (the architecture doc already names both).
- Declare the `TELEGRAM_BOT_TOKEN` and `TELEGRAM_CHAT_ID` secrets in `cloudflare.config.ts`.
- Add Vitest so the client has tests (the docs say tests arrive with the first code); Telegram is always mocked.

## Capabilities

### New Capabilities
- `telegram-client`: sending a plain-text message to the configured Telegram chat, with HTML-safe escaping, the 4096-character limit and a stable error when Telegram fails.

### Modified Capabilities

## Impact

- New files: `src/lib/telegram.ts`, `src/lib/error-code.ts`, `test/lib/telegram.spec.ts`, `vitest.config.ts`.
- `cloudflare.config.ts` gains two bindings; `pnpm typecheck` regenerates `Env`. `package.json` gains `vitest` and a `test` script.
- `docs/` (architecture, deployment, coding-standards tooling line) and `README.md` are updated to match.
- No HTTP route is added or changed; nothing is deployed.
