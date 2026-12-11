# Coding standards

## Files and names

| Kind | File | Export |
|---|---|---|
| Route | `src/routes/x.route.ts` | `xRoute` (a `Hono` instance) |
| Service | `src/services/x.service.ts` | named functions, no classes |
| Repository | `src/repositories/x.repository.ts` | `XRepository` (abstract) + one implementation per platform, e.g. `TelegramXRepository` in `telegram-x.repository.ts` |
| Fake | `src/common/testing/fakes.ts` | `InMemoryXRepository` |
| Client | `src/lib/x.ts` | named functions (external API clients only) |
| Shared HTTP code | `src/common/http/x.ts` | `ok`, `err`, `ErrorCode`, `validationHook`: import these, never rebuild a response or error by hand |
| Middleware | `src/common/auth/x.middleware.ts` | `xMiddleware` |
| Schema | `src/schemas/x.schema.ts` | `xSchema` |
| Test | `test/<area>/<name>.spec.ts` | |

## Services and repositories

- A service takes the abstract repository as an argument (`notifyBuild(repo, input)`); it never imports a concrete repository, `lib/*`, `c` or `env`.
- Repositories contain no business rules. Routes reach them only through `c.var`.
- Tests inject `InMemoryNotificationRepository` with `createApp({ notifiers: [fake] })`.

## Routes

- Define every route with `createRoute` and register it with `.openapi(route, handler)` on an `OpenAPIHono<AppEnv>({ defaultHook: validationHook })`; the request schema (`src/schemas/`) is the validation and the docs. Document each response with the helpers in `src/common/http/openapi.ts`, and add `security: [{ Bearer: [] }]` to protected routes.
- Validate every body, query and param with a schema (`zValidator`); never read raw JSON in a handler.
- Return through `c.json({ success: true, data })`; never build a failure body by hand.
- The one exception is `favicon.route.ts`: it serves an image, so it is a plain `Hono` with no envelope and no OpenAPI entry. Do not add other non-envelope routes without a reason as strong.
- Compose routes with `app.route('/x', xRoute)` so the app type keeps inference.

## Errors

- Throw `new HTTPException(status, { message })` or the project's `err(status, ErrorCode.X, 'Message.')` helper; `app.onError` shapes the body.
- Every new failure case gets an `ErrorCode` (if no existing one fits) and a test.
- Wrong credentials of any kind answer the same status, code and message.

## TypeScript

- ESM, strict. `types: []` is set, so no Node globals: use Web APIs (`fetch`, `crypto.subtle`, `URL`) only.
- Relative imports include the extension (`./x.ts`), as `allowImportingTsExtensions` is on.
- `import type` for types (`verbatimModuleSyntax`). No `any` in `src/`.
- Dependencies are Workers-compatible; do not add packages that need Node built-ins.

## Outbound HTTP

- Call other services only through `httpRequest` (`src/common/http/http-client.ts`); never call `fetch` directly. It adds the timeout and JSON handling, and its `HttpClientError` carries no URL.
- A client in `src/lib/` maps the status and `HttpClientError.kind` to an `AppError` (`err(...)`); it never lets a raw fetch error escape.

## Platforms (Telegram, Slack, Discord)

- One client per platform in `src/lib/` (`telegram.ts`, `slack.ts`, `discord.ts`), built on `httpRequest`, one function per call; callers never build platform URLs. Every failure becomes a fixed-message 502 (`TELEGRAM_ERROR`, `SLACK_ERROR`, `DISCORD_ERROR`) that never contains a token or webhook URL.
- A client takes plain text by default (it escapes and, if needed, shortens it) or, with `{ markup: true }`, markup built by a service: sent as is. A service that needs bold or links builds the markup itself, escapes **every** interpolated value for that platform and never puts caller text in markup:
  - Telegram HTML (`parse_mode: 'HTML'`, link previews off): `escapeHtml`, and `escapeHtmlAttribute` inside `href="..."`. Limit 4096.
  - Slack mrkdwn: `escapeSlack` (`& < >`), so `<!channel>` and link syntax cannot be written. Limit 3000 for plain text.
  - Discord Markdown: `escapeDiscord`, links as `[text](<url>)`, and mentions always disabled (`allowed_mentions: { parse: [] }`). Limit 2000.
- A service fits its message to the platform limit (note first, then free-text fields) instead of truncating the whole text, so the run link survives.
- Webhook URLs are secrets: accept only https on the platform's own host (`isSlackWebhookUrl`, `isDiscordWebhookUrl`), and never log them.
- Direct messages (`POST /notify/telegram/messages`) send the caller's markup (`HTML`/`MarkdownV2`) as given, with the caller's bot to the caller's chat, through `sendTelegramMessage`; `plain` is escaped. Keep `clients/buzz-client.ts` dependency-free (only `fetch`) and in step with the route's body and errors.
- Adding a platform: a client in `src/lib/`, a repository with `platform`, a case in `createNotifiers`, a style in `notify.service.ts`, the secret in `cloudflare.config.ts` and `.env.example`, tests with mocked `fetch`.

## Tooling

- Package manager: pnpm. Type check: `pnpm typecheck`. Build: `pnpm build`.
- Tests: `pnpm test` (Vitest, `test/**/*.spec.ts`, type-checked by `pnpm typecheck`); call the app with `app.request(...)` and mock `fetch` for the platforms. A test never calls the real Telegram, Slack or Discord API.
- Done means `pnpm typecheck && pnpm build && pnpm test` pass.
