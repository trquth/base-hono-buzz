# Coding standards

## Files and names

| Kind | File | Export |
|---|---|---|
| Route | `src/routes/x.route.ts` | `xRoute` (a `Hono` instance) |
| Service | `src/services/x.service.ts` | named functions, no classes |
| Repository | `src/repositories/x.repository.ts` | `XRepository` (abstract) + `TelegramXRepository` in `telegram-x.repository.ts` |
| Fake | `src/common/testing/fakes.ts` | `InMemoryXRepository` |
| Client | `src/lib/x.ts` | named functions (external API clients only) |
| Shared HTTP code | `src/common/http/x.ts` | `ok`, `err`, `ErrorCode`, `validationHook`: import these, never rebuild a response or error by hand |
| Middleware | `src/common/auth/x.middleware.ts` | `xMiddleware` |
| Schema | `src/schemas/x.schema.ts` | `xSchema` |
| Test | `test/<area>/<name>.spec.ts` | |

## Services and repositories

- A service takes the abstract repository as an argument (`notifyBuild(repo, input)`); it never imports a concrete repository, `lib/telegram.ts`, `c` or `env`.
- Repositories contain no business rules. Routes reach them only through `c.var`.
- Tests inject `InMemoryNotificationRepository` with `createApp({ notifications })`.

## Routes

- Define every route with `createRoute` and register it with `.openapi(route, handler)` on an `OpenAPIHono<AppEnv>({ defaultHook: validationHook })`; the request schema (`src/schemas/`) is the validation and the docs. Document each response with the helpers in `src/common/http/openapi.ts`, and add `security: [{ Bearer: [] }]` to protected routes.
- Validate every body, query and param with a schema (`zValidator`); never read raw JSON in a handler.
- Return through `c.json({ success: true, data })`; never build a failure body by hand.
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

## Telegram

- Send with `parse_mode: 'HTML'` and link previews off. By default `sendMessage` takes plain text: it truncates to 4096 characters and escapes it. A service that needs bold or links builds the HTML itself and sends it with `{ html: true }`: it must escape **every** interpolated value with `escapeHtml` (and `escapeHtmlAttribute` inside `href="..."`), never put caller text in markup, and keep the field limits low enough that the message fits 4096 characters (HTML mode does not truncate).
- One function per Bot API method in `src/lib/telegram.ts`; callers never build Telegram URLs.

## Tooling

- Package manager: pnpm. Type check: `pnpm typecheck`. Build: `pnpm build`.
- Tests: `pnpm test` (Vitest, `test/**/*.spec.ts`, type-checked by `pnpm typecheck`); call the app with `app.request(...)` and mock `fetch` for Telegram. A test never calls the real Telegram API.
- Done means `pnpm typecheck && pnpm build && pnpm test` pass.
