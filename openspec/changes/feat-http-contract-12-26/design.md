# Design

## Context

`src/lib/error-code.ts` already provides `AppError` and `err()`. The app is built by `createApp` in `src/app.ts` (see `refactor-notification-repository-12-26`).

## Goals / Non-Goals

**Goals:**
- One `onError`, one `notFound`, one validation hook; routes only call `ok(c, data)`.

**Non-Goals:**
- Authentication (`feat-api-auth-12-26`) and the notify route.

## Decisions

- **`src/common/http/envelope.ts`** (the Passmoji layout: shared HTTP code lives in `src/common/http/`): `envelope(data)`, `ok(c, data, status = 200)` and `failureBody(code, message, extra?)`, so the envelope exists in one place. `message` is the data's own string `message` or "OK"; `timestamp` is `new Date().toISOString()`.
- **`error-handler.ts`** (registered by `configureApp`; Passmoji's `exception.filter.ts`): `AppError` → its status and body, plus a `Retry-After` header when `extra.retryAfterSeconds` is a number; a plain 400 (malformed JSON) → 422 `VALIDATION_ERROR`; other `HTTPException`s map by status (`codeForStatus`: 401 `UNAUTHORIZED`, 403 `FORBIDDEN`, 404 `NOT_FOUND`, other 4xx `UNPROCESSABLE`, 5xx `INTERNAL_ERROR` with the fixed message); anything that is not an HTTP error → 500 `INTERNAL_ERROR`, logged with `console.error(error)` (never request headers or bodies).
- **Validation**: a shared `validationHook` for `zValidator` turns Zod issues into `details: [{ field, issue }]` (field = dotted path), throwing `err(422, VALIDATION_ERROR, details[0].issue, { details })` (the message is the first issue, as in Passmoji). Invalid JSON is also 422.
- **Version**: read from `package.json` through a JSON import (`with { type: 'json' }`), exposed by `src/common/version.ts`.
- **Codes added**: `VALIDATION_ERROR`, `NOT_FOUND`, `INTERNAL_ERROR`, `FORBIDDEN`, `UNPROCESSABLE`.
- **No CORS or docs gate** (Passmoji's `CORS_ORIGINS`, Swagger): the Worker is called server to server.

## Risks / Trade-offs

- [JSON import support in Vite/tsc] → Verified by `pnpm build` and `pnpm typecheck`; fall back to a constant if it fails.
