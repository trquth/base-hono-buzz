# Architecture

A Hono app on Cloudflare Workers that wraps the Telegram Bot API. A GitHub Action calls it when a build completes; the Worker formats the message and sends it to a Telegram chat. The repo started as the Hono starter, so everything below beyond `GET /` is the **planned** shape: keep it true as the code lands.

## Layers

```
routes → services → repositories (abstract NotificationRepository)
   ↘ common/ (http, auth)   ├─ TelegramNotificationRepository → lib/telegram.ts (Bot API)
                            └─ InMemoryNotificationRepository (common/testing/fakes.ts, tests)
```

This is the repository-service pattern: routes are thin, **services hold the rules and depend only on the abstract repository**, and the repository hides the channel. There is no database, so the repository is the notification channel.

The layout is **by layer, not by feature**. Do not create per-feature folders.

| Folder | Holds | Rules |
|---|---|---|
| `src/index.ts` | the Worker entrypoint | `export default createApp()`. `cloudflare.config.ts` loads it. |
| `src/app.ts` | `createApp(deps?)` | Builds the Hono app: injects `c.var.notifications` per request (the Telegram repository from `c.env`, or `deps.notifications` in tests), mounts middleware and routes. |
| `src/routes/` | `x.route.ts` | One `new Hono<AppEnv>()` per file (`AppEnv` from `src/app.ts`). Thin: validate input, call one service function, return its result. |
| `src/repositories/` | `x.repository.ts` | One abstract class per port (the type and the injection token) plus its implementation, e.g. `NotificationRepository` and `TelegramNotificationRepository`. No business rules; they throw `AppError` for delivery failures. |
| `src/services/` | `x.service.ts` | Business rules (message formatting, status icon). They take the abstract repository and the input as arguments, and never read `c`, `env` or `lib/telegram.ts`. |
| `src/lib/` | `telegram.ts` | The Telegram Bot API wrapper (an external client): one function per API method, built on `fetch`, no Hono imports. Used by repositories, not by services. `sendMessage({ botToken, chatId }, text, options?)` sends with `parse_mode: 'HTML'` and link previews off: plain text by default (truncated to 4096 characters ending with "…", then HTML-escaped), or, with `{ html: true }`, caller-built Telegram HTML sent as is and never truncated (also exports `escapeHtml` and `escapeHtmlAttribute`); any failure throws 502 `TELEGRAM_ERROR` with a fixed message (plus `retryAfterSeconds` on a 429) and never includes the token. |
| `src/common/http/` | `envelope.ts`, `error-code.ts`, `validation.ts`, `error-handler.ts`, `configure-app.ts`, `http-client.ts`, `openapi.ts`, `docs.ts` | Everything every route shares, as in the Passmoji API: `ok()` and the failure body, `ErrorCode` and `err()`, the `zValidator` hook, the 404 and error handlers (`createApp` calls `configureApp`), `openapi.ts` (the success and error envelope schemas and response helpers every route documents with), `docs.ts` (`mountDocs`), and `httpRequest`, the one wrapper around `fetch` for outbound calls (timeout, JSON in and out; a non-2xx status is returned as data; a missing or non-JSON response throws an `HttpClientError` of kind `network`, `timeout` or `invalid_json` that keeps no URL or cause). |
| `src/common/auth/` | `auth.middleware.ts`, `safe-equal.ts` | The bearer-key middleware and the constant-time `safeEqual`. |
| `src/common/testing/` | `fakes.ts` | In-memory repositories used by tests (`InMemoryNotificationRepository`). |
| `src/common/version.ts` | | `VERSION` from `package.json`. |
| `src/schemas/` | `x.schema.ts` | Request schemas (Zod). A route's body schema is both its validation and its OpenAPI definition. |
| `test/` | `*.spec.ts` | See [coding-standards.md](coding-standards.md). |

Use the generated `Env` type (`pnpm typecheck` regenerates it from `cloudflare.config.ts`); never hand-write the bindings type.

## HTTP contract

The shared code is in `src/common/http/` (the Passmoji API layout); import it, never rebuild a response or error by hand.

- **Success**: `{ success: true, data, message, timestamp }` through `ok(c, data)` (`envelope.ts`). `message` is the data's own string `message` when it has one, otherwise "OK"; `timestamp` is ISO 8601.
- **Failure**: `{ success: false, error: { code, message, details?, ...extra }, timestamp }` with a stable `ErrorCode`; callers branch on `code`, never on the message. The codes and `err(status, code, message, extra?)` live in `error-code.ts` (`err` returns an `AppError`, an `HTTPException` subclass carrying `code` and `extra`). When `extra.retryAfterSeconds` is a number the response also sets the `Retry-After` header.
- **Validation** (`validation.ts`, used as the `zValidator` hook): 422 `VALIDATION_ERROR` with `error.details: [{ field, issue }]` for every invalid field; `error.message` is the first issue. A body that is not JSON is also 422.
- **Codes for HTTP errors raised without one** (`error-handler.ts`): 401 `UNAUTHORIZED`, 403 `FORBIDDEN`, 404 `NOT_FOUND` ("Not found."), other 4xx `UNPROCESSABLE`, 5xx `INTERNAL_ERROR` ("Something went wrong."). A Telegram failure is 502 `TELEGRAM_ERROR`.
- **Unexpected errors** (not HTTP errors) answer 500 `INTERNAL_ERROR` with "Something went wrong." and are the only errors logged, with their stack.
- `configureApp` (`configure-app.ts`, called by `createApp`) registers the 404 and error handlers. There is no CORS: the Worker is called server to server.

## API docs (Swagger)

Routes are `OpenAPIHono` sub-apps built with `createRoute`; the Zod schemas that validate requests generate the OpenAPI 3.1 document, so docs cannot drift. `OpenAPIHono({ defaultHook: validationHook })` keeps the 422 `details` behavior.

- `GET /docs-json` (the document) and `GET /docs` (Swagger UI, assets from a CDN) are mounted by `mountDocs` in `src/common/http/docs.ts`.
- **Off unless `SWAGGER_ENABLED` is exactly `true`**: otherwise a plain 404, revealing nothing (even to valid credentials). When on, **no login on localhost** (the request URL's hostname is exactly `localhost`, `127.0.0.1` or `[::1]`, so `pnpm start:dev` opens straight into the docs; look-alikes such as `localhost.example.com` do not count, and the `Host` header is not trusted). Every other host needs Basic auth with `SWAGGER_USER` / `SWAGGER_PASSWORD` in constant time; wrong, missing or unconfigured credentials give 401 with `WWW-Authenticate`.
- Only `POST /notify` lists the `Bearer` security scheme; `/` and `/health` list none.
- A new route: define it with `createRoute` (tags, summary, request schema, responses built from `openapi.ts`, `security` if protected) and register it with `.openapi(route, handler)`; return `ok(c, data, 200)` so the handler type matches the documented response.

## Auth

- Protected routes (`/notify`) require `Authorization: Bearer <NOTIFY_API_KEY>` (`src/common/auth/auth.middleware.ts`). `GET /` and `GET /health` are public. Protected paths are listed explicitly in `src/app.ts` (`app.use('/notify/*', authMiddleware)`) so unknown paths still answer 404.
- The key is compared in constant time (both sides SHA-256 hashed). A missing header, wrong scheme, wrong key or an unset server key all give the same 401 `UNAUTHORIZED` "Invalid or missing API key."; an unset or empty `NOTIFY_API_KEY` fails closed. Authentication runs before validation and sending.
- The Telegram bot token and chat id are server-side bindings. A caller can never choose the bot or chat, and neither value ever appears in a response, log or error.

## Routes (planned)

| Method and path | Auth | Notes |
|---|---|---|
| GET `/` | public | same response as `/health` |
| GET `/health` | public | `{ status: "ok", version }` (the `package.json` version) |
| POST `/notify` | bearer | build report (body below) → sends one Telegram message, answers `{ sent: true }` |

### POST /notify body

| Field | Rule |
|---|---|
| `status` | `success`, `failure` or `cancelled` |
| `repo`, `branch`, `workflow` | non-empty, at most 200 characters |
| `commit` | non-empty, at most 64 characters; the message shows the first 7 |
| `runUrl` | https URL, at most 500 characters |
| `message` | optional note, at most 1000 characters |
| `project` | optional, non-empty, at most 200 characters; defaults to the repository name |
| `actor` | optional, non-empty, at most 100 characters (who started the run) |
| `liveUrl` | optional https URL, at most 500 characters; shown on success only |
| `failedStage` | optional, non-empty, at most 200 characters; shown on failures (default "Workflow") |

Unknown keys (such as a chat id) are ignored. The message follows the Lexigram990 build notifications (`base-nestjs-lexigram990-api/.github/workflows/deploy.yml`, `base-react-lexigram990/.github/workflows/ci.yml`) and is sent as Telegram HTML with link previews off (`src/services/notify.service.ts`):

```
✅ 🎉 <b>Build succeeded</b>         (anything but success: ❌ 🚨 <b>Build failed</b>)
🧩 Project: <project>
🚀 Live: <liveUrl>                    (success and liveUrl given)
💥 Job: <failedStage> (<status>)      (non-success; default stage "Workflow")
📦 Repo: <repo>
🌿 Branch: <branch>
🔖 Commit: <first 7 characters>
⚙️ Workflow: <workflow>
📝 Note: <message>                    (if given)
👤 By: <actor>                        (if given)
🔗 <a href="<runUrl>">View run</a>
```

A cancelled run reads as a failure with the outcome in the Job line (`Workflow (cancelled)`), as in Lexigram990. Every value is HTML-escaped (and the link's href attribute-escaped) in the service, and the field limits keep the longest message under Telegram's 4096 characters, so the HTML is sent as is.

## GitHub Action caller

`.github/workflows/notify.yml` is a **reusable workflow** (`on: workflow_call`) that posts to `POST /notify`. Inputs: `status` (required; `success`, `failure`, `cancelled`; `skipped` is reported as `cancelled`) and the optional `message`, `project`, `failed_stage` and `live_url` (the actor comes from `github.actor`). Secrets: `NOTIFY_URL` (base URL of the deployed Worker) and `NOTIFY_API_KEY`. It reads repository, branch, commit, workflow name and run URL from the `github` context, builds the JSON with `jq` (so quotes and newlines in values are safe), passes the key to curl on stdin, and always exits 0 (`continue-on-error: true`, `permissions: {}`): a failed notification never fails the build. The shell step lives inline in the workflow because a reusable workflow called from another repository cannot read this repository's files; `test/workflow/notify.spec.ts` extracts and runs it against a stub server.

Caller (in the repository whose build you want to report):

```yaml
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: pnpm install && pnpm build
  notify:
    needs: build
    if: always()
    uses: <owner>/base-hono-buzz/.github/workflows/notify.yml@main
    with:
      status: ${{ needs.build.result }}
      project: My App                # optional
      failed_stage: Build and test   # optional, shown on failures
      live_url: https://app.example.com   # optional, shown on success
    secrets:
      NOTIFY_URL: ${{ secrets.NOTIFY_URL }}
      NOTIFY_API_KEY: ${{ secrets.NOTIFY_API_KEY }}
```
