# Tasks

## 1. Contract helpers

- [x] 1.1 Add `VALIDATION_ERROR`, `NOT_FOUND`, `INTERNAL_ERROR` to `src/lib/error-code.ts`, create `src/lib/http.ts` (`ok`, `failureBody`) and `src/lib/version.ts`; verify `test/lib/http.spec.ts` covers both bodies.
- [x] 1.2 Add the zod dependencies (`zod`, `@hono/zod-validator`, pinned) and `validationHook` in `src/lib/validation.ts`; verify a test maps two invalid fields and a non-JSON body to 422 `VALIDATION_ERROR` with `details`.

## 2. App behavior

- [x] 2.1 Add `app.onError` and `app.notFound` in `src/app.ts`; verify `test/app.spec.ts` covers the known-error, 404 and unexpected-error scenarios, including that the console receives the stack only for unexpected errors.
- [x] 2.2 Add `src/routes/health.route.ts` (`GET /health`) and make `GET /` use the same route file; verify the two health scenarios.
- [x] 2.3 Update `docs/architecture.md` (contract, routes table) and `README.md`; verify they match the code.
- [x] 2.4 Run `openspec validate --all --strict`, `pnpm typecheck`, `pnpm build` and `pnpm test`; verify all pass.

## 3. Passmoji envelope (added after `refactor-http-common-12-26`)

- [x] 3.1 Add `message` and `timestamp` to the success envelope and `timestamp` to the failure body in `src/common/http/envelope.ts`; verify `test/common/http/envelope.spec.ts` covers "OK", a body's own `message`, and an ISO 8601 timestamp (`Date.parse` is a number and `toISOString()` round-trips).
- [x] 3.2 Add `FORBIDDEN` and `UNPROCESSABLE` codes and `codeForStatus` in `src/common/http/error-handler.ts`, set the `Retry-After` header from `retryAfterSeconds`, and make the validation message the first issue; verify `test/common/http/contract.spec.ts` covers 401, 403, 404, 409 and 5xx HTTP errors, the header present with 30 and absent without it, and that only non-HTTP errors are logged.
- [x] 3.3 Update the other tests that assert exact bodies (`test/common/auth/auth.spec.ts`, `test/routes/notify.spec.ts`, `test/app.spec.ts`) to assert `code`, `message` and the timestamp shape; verify `pnpm test` passes.
- [x] 3.4 Update `docs/architecture.md` (HTTP contract) and `README.md` (response examples); verify they match the code, then run `openspec validate --all --strict`, `pnpm typecheck`, `pnpm build` and `pnpm test`.
