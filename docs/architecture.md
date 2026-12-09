# Architecture

A Hono app on Cloudflare Workers that wraps the Telegram Bot API. A GitHub Action calls it when a build completes; the Worker formats the message and sends it to a Telegram chat. The repo started as the Hono starter, so everything below beyond `GET /` is the **planned** shape: keep it true as the code lands.

## Layers

```
routes → services → lib (Telegram client)
   ↘ middleware (auth, errors)
```

The layout is **by layer, not by feature**. Do not create per-feature folders.

| Folder | Holds | Rules |
|---|---|---|
| `src/index.ts` | the Hono app (default export) | Only mounts middleware and routes. `cloudflare.config.ts` loads it as the Worker entrypoint. |
| `src/routes/` | `x.route.ts` | One `new Hono<{ Bindings: Env }>()` per file. Thin: validate input, call one service function, return its result. |
| `src/services/` | `x.service.ts` | Business rules (message formatting, status emoji, escaping). They take `env` and the input as arguments and never read `c`. |
| `src/lib/` | `telegram.ts` and other clients | The Telegram Bot API wrapper: one function per API method (`sendMessage`...), built on `fetch`. No Hono imports. |
| `src/middleware/` | `x.middleware.ts` | Auth, error handling. |
| `src/schemas/` | `x.schema.ts` | Request schemas (Zod via `@hono/zod-validator`). |
| `test/` | `*.spec.ts` | See [coding-standards.md](coding-standards.md). |

Use the generated `Env` type (`pnpm typecheck` regenerates it from `cloudflare.config.ts`); never hand-write the bindings type.

## HTTP contract

- **Success**: `{ success: true, data }`.
- **Failure**: `{ success: false, error: { code, message } }` with a stable `ErrorCode` (`src/lib/error-code.ts`); callers branch on `code`, never on the message. Validation failures are 422 `VALIDATION_ERROR`; a Telegram API failure is 502 `TELEGRAM_ERROR`. Unexpected errors answer 500 "Something went wrong." and are the only ones logged with a stack.
- One `app.onError` handler in `src/index.ts` produces every failure body.

## Auth

- Every route except `GET /` and `GET /health` requires `Authorization: Bearer <NOTIFY_API_KEY>`, compared in constant time.
- The Telegram bot token and chat id are server-side bindings. A caller can never choose the bot or chat, and neither value ever appears in a response, log or error.

## Routes (planned)

| Method and path | Auth | Notes |
|---|---|---|
| GET `/` | public | liveness text |
| GET `/health` | public | `{ status, version }` |
| POST `/notify` | bearer | `{ status, repo, branch, commit, workflow, runUrl, message? }` → sends one Telegram message |

## GitHub Action caller

`.github/workflows/` holds the workflow that calls `POST /notify` after the build job, with `if: always()` so failures notify too. It reads `NOTIFY_URL` and `NOTIFY_API_KEY` from GitHub repository secrets and fills the payload from the `github` context (`repository`, `ref_name`, `sha`, `workflow`, run URL) and `job.status`. A notify failure must not fail the build (`continue-on-error: true`).
