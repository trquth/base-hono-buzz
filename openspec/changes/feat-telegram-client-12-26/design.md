# Design

## Context

`src/` holds only the Hono starter. `docs/architecture.md` puts the Bot API wrapper in `src/lib/telegram.ts` (no Hono imports, one function per API method) and the shared error list in `src/lib/error-code.ts`. The project has no test runner yet, and `types: []` means no Node globals, so only Web APIs are available. See proposal.md for motivation.

## Goals / Non-Goals

**Goals:**
- One `sendMessage` function that routes can call with `env` values and plain text.
- Failure behaviour that the HTTP layer can turn into a response without inspecting Telegram's body.

**Non-Goals:**
- Formatted (bold, link) messages. The text is plain; a later change can add a trusted-HTML option when the notify route needs it.
- Retries, queues or other Bot API methods.
- The `app.onError` handler and the HTTP envelope (they belong to `feat-notify-route-12-26`).

## Decisions

- **Signature**: `sendMessage(creds: { botToken: string; chatId: string }, text: string): Promise<void>`. It takes the two binding values rather than `Env`, so the function is testable without a Worker and cannot read other bindings. Alternative: pass `Env`; rejected because it couples `lib/` to the generated type.
- **Plain text in, HTML mode out**: the client always escapes and always sends `parse_mode: 'HTML'`. This makes it impossible for a commit message or branch name to break the request. Alternative: send with no parse mode; rejected because the docs standardize on HTML and the later route will want bold labels.
- **Truncate before escaping**: cut the plain text first, then escape. Escaped entities (`&lt;`) count as one character after Telegram parses them, so the 4096 limit applies to the plain text. This also guarantees no entity is split. The cut leaves room for the trailing "…" (the first 4095 characters plus "…"). Length is counted in UTF-16 units (what Telegram counts), and the cut never splits a surrogate pair.
- **Errors**: add `ErrorCode.TELEGRAM_ERROR` and `err()` in `src/lib/error-code.ts`; `err` returns an `HTTPException` carrying `code` and `extra`, so the later `onError` can read them. The thrown message is fixed; Telegram's `description` is not forwarded (it can echo user input), and `retry_after` becomes `retryAfterSeconds`.
- **Transport**: `fetch` to `https://api.telegram.org/bot<token>/sendMessage` with a JSON body, wrapped in `try/catch` and an `AbortSignal.timeout(10_000)`. The URL is built in one place and never logged or put in an error.
- **Secrets**: `TELEGRAM_BOT_TOKEN` and `TELEGRAM_CHAT_ID` are both `bindings.secret()`; local values go in `.env`.
- **Tests**: Vitest, plain unit tests that stub `globalThis.fetch`; no Worker pool is needed because the client only uses Web APIs. Alternative: `@cloudflare/vitest-pool-workers`; deferred until a route test needs real bindings.

## Risks / Trade-offs

- [Callers cannot send formatted text yet] → Accepted; extend in the notify-route change via a MODIFIED requirement.
- [Vitest and `cf` tooling are both beta/new] → Keep the config minimal (`node` environment, `test/**/*.spec.ts`) so it does not depend on the Vite Worker plugin.
- [Truncation edge cases with emoji] → Count UTF-16 units and back off one unit if the cut would split a surrogate pair; a test covers it.
