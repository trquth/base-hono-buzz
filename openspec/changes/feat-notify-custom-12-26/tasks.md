# Tasks

## 1. Schema and service

- [x] 1.1 Create `src/schemas/custom-notify.schema.ts`; verify `test/schemas/custom-notify.spec.ts` covers valid plain and html input, the default format, missing/empty/whitespace text, 4096 accepted and 4097 rejected, an unknown format, and stripped unknown keys.
- [x] 1.2 Create `src/services/custom-notify.service.ts`; verify `test/services/custom-notify.spec.ts` uses the in-memory repository and checks the exact text and `{ html }` option for both formats, and that a failing repository propagates its error.

## 2. Route

- [x] 2.1 Create `src/routes/custom-notify.route.ts`, mount it at `/notify/custom` in `src/app.ts` and rename the OpenAPI tags of both notify routes; verify `test/routes/custom-notify.spec.ts` covers every scenario of the spec through `app.request` (success, 422s, 401 before validation with nothing sent, ignored `chatId`/`botToken`, 502).
- [x] 2.2 Verify no leak: a test asserts neither the bot token nor `NOTIFY_API_KEY` appears in responses or console output on success and failure paths.
- [x] 2.3 Update `test/common/http/openapi.spec.ts` for the new path, its security and its tag; verify the "Documented in OpenAPI" scenario passes.

## 3. Docs and gates

- [x] 3.1 Update `docs/architecture.md` (routes table and body), `docs/ai-instructions.md` and `README.md` (a `curl` example); verify the documented payloads pass the schema.
- [x] 3.2 Run `openspec validate --all --strict`, `pnpm typecheck`, `pnpm build` and `pnpm test`, and a `pnpm exec hono request /notify/custom` smoke check; verify all pass.

## 4. Platforms

- [x] 4.1 Accept `platforms` and reject `html` for Slack and Discord targets (`assertFormatSupported`); verify `test/routes/platforms.spec.ts` covers plain text on every platform and the 422 for html.
