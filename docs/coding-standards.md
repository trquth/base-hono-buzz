# Coding standards

## Files and names

| Kind | File | Export |
|---|---|---|
| Route | `src/routes/x.route.ts` | `xRoute` (a `Hono` instance) |
| Service | `src/services/x.service.ts` | named functions, no classes |
| Client | `src/lib/x.ts` | named functions |
| Middleware | `src/middleware/x.middleware.ts` | `xMiddleware` |
| Schema | `src/schemas/x.schema.ts` | `xSchema` |
| Test | `test/<area>/<name>.spec.ts` | |

## Routes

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

## Telegram

- Send with `parse_mode: 'HTML'` and escape every interpolated value (`&`, `<`, `>`). Messages are capped at 4096 characters; truncate, don't fail.
- One function per Bot API method in `src/lib/telegram.ts`; callers never build Telegram URLs.

## Tooling

- Package manager: pnpm. Type check: `pnpm typecheck`. Build: `pnpm build`.
- Tests (once added): Vitest; call the app with `app.request(...)` and mock `fetch` for Telegram. A test never calls the real Telegram API.
- Done means `pnpm typecheck && pnpm build` pass, plus `pnpm test` once it exists.
