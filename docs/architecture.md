# Architecture

A Hono app on Cloudflare Workers that sends build notifications to Telegram, Slack and Discord. A GitHub Action calls it when a build completes; the Worker formats the message for each configured platform and sends it. The repo started as the Hono starter, so everything below beyond `GET /` is the **planned** shape: keep it true as the code lands.

## Layers

```
routes → services → repositories (abstract NotificationRepository)
   ↘ common/ (http, auth)   ├─ TelegramNotificationRepository → lib/telegram.ts (Bot API)
                            ├─ SlackNotificationRepository    → lib/slack.ts (incoming webhook)
                            ├─ DiscordNotificationRepository  → lib/discord.ts (webhook)
                            └─ InMemoryNotificationRepository (common/testing/fakes.ts, tests)

routes pick targets (services/notify-targets.ts: selectTargets, deliver) from the repositories
common/notify/notifiers.ts builds one per configured platform

direct messages: routes/telegram-message.route.ts → services/telegram-message.service.ts → MessageRepository (abstract)
   (caller's botToken + chatId)                      ├─ TelegramMessageRepository → lib/telegram.ts (sendTelegramMessage)
                                                     └─ InMemoryMessageRepository (tests)
```

This is the repository-service pattern: routes are thin, **services hold the rules and depend only on the abstract repository**, and the repository hides the channel. There is no database, so the repository is the notification channel.

The layout is **by layer, not by feature**. Do not create per-feature folders.

| Folder | Holds | Rules |
|---|---|---|
| `src/index.ts` | the Worker entrypoint | `export default createApp()`. `cloudflare.config.ts` loads it. |
| `src/app.ts` | `createApp(deps?)` | Builds the Hono app: injects `c.var.notifiers` per request (one repository per configured platform, built from `c.env` by `common/notify/notifiers.ts`, or `deps.notifiers` in tests), and `c.var.messenger` (builds a `MessageRepository` for the bot and chat a request names, or `deps.messenger`), mounts middleware and routes. |
| `src/routes/` | `x.route.ts` | One `new Hono<AppEnv>()` per file (`AppEnv` from `src/app.ts`). Thin: validate input, call one service function, return its result. |
| `src/repositories/` | `x.repository.ts` | One abstract class per port (the type and the injection token) plus its implementation, e.g. `NotificationRepository` with a Telegram, Slack and Discord implementation, each with a `platform`. No business rules; they throw `AppError` for delivery failures. |
| `src/services/` | `x.service.ts` | Business rules (message formatting, status icon). They take the abstract repository and the input as arguments, and never read `c`, `env` or `lib/*`. `notify.service.ts` renders the build message per platform; `notify-targets.ts` chooses the targets and delivers to all of them. |
| `src/lib/` | `telegram.ts`, `slack.ts`, `discord.ts` | The platform clients (external clients): one function per call, built on `httpRequest`, no Hono imports. Used by repositories, not by services. `slack.ts` and `discord.ts` post to an incoming webhook (`sendSlackMessage`, `sendDiscordMessage`; Discord always disables mentions); each exports its escaping function and webhook URL check, and fails with a fixed `SLACK_ERROR` or `DISCORD_ERROR` that never contains the URL. Telegram details: `sendMessage({ botToken, chatId }, text, options?)` sends with `parse_mode: 'HTML'` and link previews off: plain text by default (truncated to 4096 characters ending with "…", then HTML-escaped), or, with `{ html: true }`, caller-built Telegram HTML sent as is and never truncated (also exports `escapeHtml` and `escapeHtmlAttribute`); any failure throws 502 `TELEGRAM_ERROR` with a fixed message (plus `retryAfterSeconds` on a 429) and never includes the token. `sendTelegramMessage({ botToken, chatId }, { text, parseMode, photoUrl?, buttons? })` (direct messages) sends text or a photo with caption in `HTML`, `MarkdownV2` or escaped `plain`, with an optional inline keyboard, and returns `{ messageId }`; it shares the same token-free error mapping. |
| `src/common/http/` | `envelope.ts`, `error-code.ts`, `validation.ts`, `error-handler.ts`, `configure-app.ts`, `http-client.ts`, `openapi.ts`, `docs.ts` | Everything every route shares, as in the Passmoji API: `ok()` and the failure body, `ErrorCode` and `err()`, the `zValidator` hook, the 404 and error handlers (`createApp` calls `configureApp`), `openapi.ts` (the success and error envelope schemas and response helpers every route documents with), `docs.ts` (`mountDocs`), and `httpRequest`, the one wrapper around `fetch` for outbound calls (timeout, JSON in and out; a non-2xx status is returned as data; a missing or non-JSON response throws an `HttpClientError` of kind `network`, `timeout` or `invalid_json` that keeps no URL or cause). |
| `src/common/auth/` | `auth.middleware.ts`, `safe-equal.ts` | The bearer-key middleware and the constant-time `safeEqual`. |
| `clients/` | `buzz-client.ts` | The dependency-free client other projects copy to call `POST /notify/telegram/messages` (`createBuzzClient`, `BuzzError`). Not part of the Worker; type-checked and tested here. |
| `src/common/testing/` | `fakes.ts` | In-memory repositories used by tests (`InMemoryNotificationRepository`, `InMemoryMessageRepository`). |
| `src/routes/favicon.route.ts` | `faviconRoute` | GET `/favicon.svg` and `/favicon.ico`: the app icon as `image/svg+xml`, cached a day. The one exception to the envelope and OpenAPI rules (it is an image), so a plain `Hono<AppEnv>`. |
| `assets/` | `icon.svg` | The app icon (C2PA metadata stripped), imported with Vite `?raw` (`src/types/raw.d.ts`) and shown in `README.md`. |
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
- The favicon routes are not in the document. The Swagger UI page is rendered by `mountDocs` with its own `<head>` that links Swagger's default favicons from the same CDN as its assets (`swagger-ui-dist/favicon-32x32.png`, `-16x16.png`), so the docs tab keeps the Swagger icon instead of falling back to the app's `/favicon.ico`; the body is `@hono/swagger-ui`'s `SwaggerUI`.
- The notify routes (including `POST /notify/telegram/messages`) list the `Bearer` security scheme; `/` and `/health` list none.
- A new route: define it with `createRoute` (tags, summary, request schema, responses built from `openapi.ts`, `security` if protected) and register it with `.openapi(route, handler)`; return `ok(c, data, 200)` so the handler type matches the documented response.

## Auth

- Protected routes (`/notify/*`, including `/notify/<platform>/*`) require `Authorization: Bearer <NOTIFY_API_KEY>` (`src/common/auth/auth.middleware.ts`): one key for every platform. `GET /` and `GET /health` are public. Protected paths are listed explicitly in `src/app.ts` (`app.use('/notify/*', authMiddleware)`) so unknown paths still answer 404.
- The key is compared in constant time (both sides SHA-256 hashed). A missing header, wrong scheme, wrong key or an unset server key all give the same 401 `UNAUTHORIZED` "Invalid or missing API key."; an unset or empty `NOTIFY_API_KEY` fails closed. Authentication runs before validation and sending.
- The Telegram bot token and chat id and the Slack and Discord webhook URLs are server-side bindings. A caller can never choose a bot, chat, channel or webhook (the body only picks among configured platforms), and no such value ever appears in a response, log or error. **One exception:** `POST /notify/telegram/messages` sends with the `botToken` to the `chatId` in its body (acceptable only because `NOTIFY_API_KEY` is required); those values are likewise never echoed, logged or put in an error. **A second, narrower one:** `POST /notify/telegram/me` sends with the `botToken` in its body, but always to the server's own `TELEGRAM_CHAT_ID` (never a caller-chosen chat); the token is never echoed or logged. A webhook URL is used only if it is https on the platform's own host.

## Routes (planned)

| Method and path | Auth | Notes |
|---|---|---|
| GET `/` | public | same response as `/health` |
| GET `/favicon.svg`, `/favicon.ico` | public | the app icon (`image/svg+xml`, `Cache-Control: public, max-age=86400`); no envelope, not in OpenAPI |
| GET `/health` | public | `{ status: "ok", version }` (the `package.json` version) |
| POST `/notify` | bearer | build report (template, body below) → sends one message per target platform, answers `{ sent: true, results }` |
| POST `/notify/<platform>/build`, `/notify/<platform>/custom` | bearer | `<platform>` is `telegram`, `slack` or `discord`: the same build report (no `platforms`) or custom content (`{ text }`; `format` only on Telegram) sent to that platform only, answers `{ sent: true, platform }`; 503 `NOT_CONFIGURED` if it is not configured. `src/routes/platform.route.ts` |
| POST `/notify/custom` | bearer | custom content `{ text, format?, platforms? }` (body below) → sends one message per target platform, answers `{ sent: true, results }` |
| POST `/notify/telegram/me` | bearer | the body of `/notify/telegram/messages` without `chatId` (`{ botToken, text, parseMode?, photoUrl?, buttons? }`) → one Telegram message with the caller's bot to the server's own `TELEGRAM_CHAT_ID`, answers `{ sent: true, messageId }`; 503 `NOT_CONFIGURED` if no chat id is set. No chat can be passed. Shares the content fields (`telegramContentShape`) and `sendDirectMessage` with the messages route. `src/routes/me-notify.route.ts`, `src/services/me-notify.service.ts`, `src/schemas/me-notify.schema.ts`; Swagger tag "Notify me" |
| POST `/notify/telegram/messages` | bearer | one Telegram message with the caller's bot to any chat (body below), answers `{ sent: true, messageId }`. `src/routes/telegram-message.route.ts` |

### POST /notify body

| Field | Rule |
|---|---|
| `status` | `success`, `failure` or `cancelled` |
| `repo`, `branch`, `workflow` | non-empty, at most 200 characters |
| `commit` | non-empty, at most 64 characters; the message shows the first 7 |
| `runUrl` | https URL, at most 500 characters |
| `message` | optional note, at most 1000 characters |
| `platforms` | optional list of `telegram`, `slack`, `discord` (1 to 3); omitted means every configured platform |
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

### POST /notify/custom body

| Field | Rule |
|---|---|
| `text` | required, trimmed, 1 to 4096 characters |
| `format` | optional: `plain` (default) or `html` (Telegram only) |
| `platforms` | optional list of `telegram`, `slack`, `discord`; omitted means every configured platform |

`plain` is shown exactly as written (the client escapes it). `html` is sent as given with Telegram's HTML subset (`<b>`, `<i>`, `<a href>`, `<code>`, ...), so the caller owns the markup and escaping; this is acceptable only because the bearer key is required. Malformed HTML makes Telegram reject the message and the API answers 502 `TELEGRAM_ERROR` (Telegram's description is not forwarded). Unknown keys such as a chat id are ignored, so the destination cannot be chosen. Code: `src/schemas/custom-notify.schema.ts`, `src/services/custom-notify.service.ts`, `src/routes/custom-notify.route.ts`. Swagger groups the two APIs as "Build notification (template)" and "Custom notification".

### POST /notify/telegram/messages body

Dynamic content for any project with its own Telegram bot: buzz sends with **the caller's bot** (`botToken`) to **any chat** (`chatId`), so presses on its inline buttons still go to that bot's webhook; the project keeps its webhook and `answerCallbackQuery`. Buzz holds no per-project config: a new project needs no buzz change.

| Field | Rule |
|---|---|
| `botToken` | required, `<bot id>:<secret>` as @BotFather issues it (`^\d{1,20}:[A-Za-z0-9_-]{20,80}$`); never echoed (validation messages are fixed) |
| `chatId` | required: an integer, a numeric string (negative for groups) or `@channel_name`; a number is sent as a string |
| `text` | required, trimmed, 1 to 4096 characters; with `photoUrl`, at most 1024 (the caption) |
| `parseMode` | `HTML` (default), `MarkdownV2`: sent as given, the caller owns markup and escaping (acceptable only because the bearer key is required); `plain`: escaped and sent as HTML, shown as written |
| `photoUrl` | optional https URL, at most 500 characters → `sendPhoto` with the text as caption |
| `buttons` | optional, 1 to 10 rows of 1 to 8 `{ text (1 to 64), callbackData (1 to 64 bytes) }` or `{ text, url (https) }`, exactly one of the two → `reply_markup.inline_keyboard` |

Link previews are off. Unknown keys are stripped. A Telegram failure, including an unknown token or chat, is 502 `TELEGRAM_ERROR` (with `Retry-After` on a 429). Code: `src/schemas/telegram-message.schema.ts`, `src/services/telegram-message.service.ts`, `src/repositories/telegram-message.repository.ts`, `sendTelegramMessage` in `src/lib/telegram.ts`. Swagger tag: "Telegram messages".

### Platforms and results

A platform is configured when its secrets are set (`TELEGRAM_BOT_TOKEN` + `TELEGRAM_CHAT_ID`; `SLACK_WEBHOOK_URL` on `hooks.slack.com/services/`; `DISCORD_WEBHOOK_URL` on `discord.com/api/webhooks/`); anything else leaves it off. A request goes to the named platforms or all configured ones; naming one that is not configured is 422, and none configured at all is 503 `NOT_CONFIGURED`. A platform that fails never blocks the others:

- **200** when at least one sent: `data: { sent: true, results: { telegram: "sent", slack: "failed" } }`.
- **All failed, one target**: that platform's own error (`TELEGRAM_ERROR`, `SLACK_ERROR` or `DISCORD_ERROR`, with `Retry-After` when rate limited).
- **All failed, several targets**: 502 `NOTIFICATION_ERROR` with `error.platforms: [{ platform, code }]`.

The same layout is written in each platform's markup (Telegram HTML, Slack mrkdwn, Discord Markdown) and fitted to its limit (4096, 3000, 2000 characters): the note is shortened first, then the free-text fields, so the run link stays whole. Discord messages are sent with mentions disabled. Custom `format: "html"` is Telegram-only (422 if another platform is targeted); plain text is escaped per platform.

## GitHub Action caller

`.github/workflows/deploy.yml` releases the Worker on a `vX.Y.Z` tag on main: a `verify` job (typecheck, test, build, upload the build), a `deploy` job in the `production` environment (secrets check, dry run, `cf deploy --prebuilt --secrets-file .github/worker-secrets.env`, which uploads the Worker's secrets from the `BUZZ_*` repository secrets on every deploy), and a `notify` job that reports the result to Telegram through `notify.yml` (`NOTIFY_URL` is `https://buzz.tranquthien.workers.dev`, written in the workflow, and the key is `BUZZ_NOTIFY_API_KEY`); see [deployment.md](deployment.md). `pnpm release` (`scripts/release.sh`) cuts the tag, and `pnpm manage` (`scripts/manage.sh`) is a menu over the everyday commands.

`.github/workflows/notify.yml` is a **reusable workflow** (`on: workflow_call`) that posts the build report to `POST /notify/telegram/build` (Telegram only). Inputs: `status` (required; `success`, `failure`, `cancelled`; `skipped` is reported as `cancelled`) and the optional `message`, `project`, `failed_stage` and `live_url` (the actor comes from `github.actor`). Secrets: `NOTIFY_URL` (base URL of the deployed Worker) and `NOTIFY_API_KEY`. It reads repository, branch, commit, workflow name and run URL from the `github` context, builds the JSON with `jq` (so quotes and newlines in values are safe), passes the key to curl on stdin, and always exits 0 (`continue-on-error: true`, `permissions: {}`): a failed notification never fails the build. The shell step lives inline in the workflow because a reusable workflow called from another repository cannot read this repository's files; `test/workflow/notify.spec.ts` extracts and runs it against a stub server.

Caller (in the repository whose build you want to report):

```yaml
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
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
