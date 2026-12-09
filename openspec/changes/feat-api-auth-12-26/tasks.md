# Tasks

## 1. Middleware

- [x] 1.1 Declare `NOTIFY_API_KEY` as `bindings.secret()` in `cloudflare.config.ts`, add it to `.env.example`, add `UNAUTHORIZED` to `ErrorCode`; verify `pnpm typecheck` exposes `Env.NOTIFY_API_KEY`.
- [x] 1.2 Create `src/middleware/auth.middleware.ts`; verify `test/middleware/auth.spec.ts` has a test for each scenario (missing, wrong, wrong scheme, correct, empty server key) and that the failure responses are byte-identical.
- [x] 1.3 Verify no leak: a test spies on `console` and asserts neither key appears in the response or the logs.

## 2. Wiring and docs

- [x] 2.1 Apply the middleware to the protected routes in `src/app.ts`; verify the public routes need no credentials and an unauthenticated invalid body answers 401 and sends nothing (fake repository records zero messages).
- [x] 2.2 Update `docs/architecture.md` (Auth), `docs/deployment.md` (bindings), `docs/ai-instructions.md` (never-log list) and `README.md`; verify they match the code.
- [x] 2.3 Run `openspec validate --all --strict`, `pnpm typecheck`, `pnpm build` and `pnpm test`; verify all pass.
