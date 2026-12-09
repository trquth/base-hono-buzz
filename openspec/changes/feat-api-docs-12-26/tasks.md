# Tasks

## 1. OpenAPI routes

- [x] 1.1 Add `@hono/zod-openapi` and `@hono/swagger-ui` (pinned); create `src/common/http/openapi.ts` (`successEnvelopeSchema`, `errorEnvelopeSchema`, response helpers) and retype `validationHook` for OpenAPIHono; verify `pnpm typecheck` passes.
- [x] 1.2 Convert `health.route.ts` and `notify.route.ts` to `createRoute` + `OpenAPIHono`, and `createApp` to `OpenAPIHono` with `defaultHook`, the Bearer security scheme and the existing auth middleware; verify all existing tests pass unchanged (move `contract.spec.ts` off `zValidator` and remove `@hono/zod-validator`).
- [x] 1.3 Verify `test/common/http/openapi.spec.ts` covers the "describes every route" scenarios against the generated document.

## 2. Docs gating

- [x] 2.1 Extract `safeEqual` to `src/common/auth/safe-equal.ts` (used by the bearer middleware) and create `src/common/http/docs.ts` (`mountDocs`); verify `test/common/http/docs.spec.ts` covers disabled, disabled with credentials, no/wrong/correct credentials, empty password, Swagger UI page, and that no credential appears in responses or logs.
- [x] 2.2 Declare `SWAGGER_ENABLED`, `SWAGGER_USER`, `SWAGGER_PASSWORD` (all `bindings.secret()`) in `cloudflare.config.ts` and `.env.example`; verify `pnpm typecheck` exposes them on `Env`.

## 3. Docs and gates

- [x] 3.1 Update `docs/architecture.md`, `docs/deployment.md`, `docs/coding-standards.md` (routes use `createRoute`), `docs/ai-instructions.md` (never log docs credentials) and `README.md`; verify they match the code.
- [x] 3.2 Run `openspec validate --all --strict`, `pnpm typecheck`, `pnpm build`, `pnpm test`, and a `pnpm exec hono request /docs-json` smoke check; verify all pass.

## 4. Local access without a login

- [x] 4.1 Skip the Basic-auth check for the local hostnames in `src/common/http/docs.ts`, and make the existing docs tests use a non-local host (`https://notifier.example.com`); verify `test/common/http/docs.spec.ts` covers every scenario of "No login on localhost" (local, other host, disabled locally, look-alike hostnames, credentials still accepted locally).
- [x] 4.2 Update `docs/architecture.md`, `docs/deployment.md` and `README.md`; verify the docs say no login is asked on localhost and Basic auth still applies elsewhere, then run `openspec validate --all --strict`, `pnpm typecheck`, `pnpm build` and `pnpm test`.
