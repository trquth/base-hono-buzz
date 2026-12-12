# Tasks

## 1. Schema and service

- [x] 1.1 Share the content fields in `src/schemas/telegram-message.schema.ts` and create `src/schemas/me-notify.schema.ts` (the messages body without `chatId`); verify `test/schemas/telegram-message.spec.ts` is unchanged and `test/schemas/me-notify.spec.ts`.
- [x] 1.2 Create `src/services/me-notify.service.ts` (delegates to `sendDirectMessage`); verify `test/services/me-notify.spec.ts`.

## 2. Route

- [x] 2.1 Create `src/routes/me-notify.route.ts`, mount it at `/notify/telegram/me` in `src/app.ts`; verify `test/routes/me-notify.spec.ts` and the path list in `test/common/http/openapi.spec.ts`.

## 3. Docs and gates

- [x] 3.1 Docs: update `docs/architecture.md` and `README.md`.
- [x] 3.2 `pnpm typecheck && pnpm build`, `pnpm test`, `openspec validate --all --strict`.
