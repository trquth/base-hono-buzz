# Tasks

## 1. Routes

- [x] 1.1 Add `selectPlatform` and `createPlatformRoutes`, the 503 response and `platformSentSchema` in OpenAPI, and mount the routes in `src/app.ts`; verify `test/routes/platform-routes.spec.ts` covers every scenario for each platform and `test/common/http/openapi.spec.ts` the "Documented in OpenAPI" scenario.

## 2. Docs and gates

- [x] 2.1 Update `README.md`, `docs/architecture.md`, `docs/deployment.md`, `docs/coding-standards.md` and `docs/ai-instructions.md`; verify the documented paths, bodies and keys match the code.
- [x] 2.2 Run `openspec validate --all --strict`, `pnpm typecheck`, `pnpm build` and `pnpm test`; verify all pass.
