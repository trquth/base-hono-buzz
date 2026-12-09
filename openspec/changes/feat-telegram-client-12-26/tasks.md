# Tasks

## 1. Errors and bindings

- [x] 1.1 Create `src/lib/error-code.ts` with `ErrorCode` (`TELEGRAM_ERROR`) and `err(status, code, message, extra?)`; verify `pnpm typecheck` passes and a unit test in `test/lib/error-code.spec.ts` checks status, code, message and extra.
- [x] 1.2 Declare `TELEGRAM_BOT_TOKEN` and `TELEGRAM_CHAT_ID` as `bindings.secret()` in `cloudflare.config.ts`, add placeholder lines to a new `.env.example`, and verify `pnpm typecheck` regenerates `Env` with both names.
- [x] 1.3 Update `docs/deployment.md` (both bindings are secrets) and `docs/architecture.md` (error helper location) and verify they match the code.

## 2. Test setup

- [x] 2.1 Add `vitest` as a pinned dev dependency, a `test` script (`vitest run`) and a minimal `vitest.config.ts` (`node` environment, `test/**/*.spec.ts`); verify `pnpm test` runs and reports the error-code spec as passing.
- [x] 2.2 Update the Tooling lines in `docs/coding-standards.md` and the Commands section in `CLAUDE.md` so `pnpm test` is listed and "once it exists" wording is removed; verify no stale wording remains with a search.

## 3. Telegram client

- [x] 3.1 Implement `escapeHtml` and `truncate` (UTF-16 length, never splits a surrogate pair, ends with "…") in `src/lib/telegram.ts`; verify tests cover "<b>&</b>", exactly 4096, 5000 and a long run of "<" and emoji.
- [x] 3.2 Implement `sendMessage(creds, text)` per the design (URL built once, JSON body with `chat_id`, `text`, `parse_mode: 'HTML'`, 10 s timeout); verify the success test asserts one request with the expected URL, chat id, text and parse mode.
- [x] 3.3 Map failures to `err(502, ErrorCode.TELEGRAM_ERROR, 'Could not send the Telegram message.')` for `ok: false`, non-JSON responses, thrown fetch errors and timeouts, adding `retryAfterSeconds` for 429; verify one test per scenario in `specs/telegram-client/spec.md`.
- [x] 3.4 Verify no leak: a test spies on `console` and asserts neither the thrown error (message, extra, cause) nor any log line contains the bot token.

## 4. Docs and gates

- [x] 4.1 Update `docs/architecture.md` (lib section: signature and behaviour of `sendMessage`) and `README.md` (the two secrets and `.env` setup); verify by reading both against the code.
- [x] 4.2 Run `openspec validate --all --strict`, `pnpm typecheck`, `pnpm build` and `pnpm test`; verify all pass.

## 5. HTML mode (added for the Lexigram990-style build message)

- [x] 5.1 Add `sendMessage(creds, text, { markup: true })` (text sent as is, never truncated), `escapeHtmlAttribute` and `disable_web_page_preview: true` to `src/lib/telegram.ts`; verify `test/lib/telegram.spec.ts` covers the "Send caller-built HTML as is" and "Link previews are off" scenarios and the updated request body.
- [x] 5.2 Pass the option through `NotificationRepository.send(text, { markup })`, `TelegramNotificationRepository` and the in-memory fake (which records the options); verify the repository tests cover it and update `docs/architecture.md` and `docs/coding-standards.md`.
