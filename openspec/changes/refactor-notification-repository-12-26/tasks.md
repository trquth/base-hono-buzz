# Tasks

## 1. Repository layer

- [x] 1.1 Create `src/repositories/notification.repository.ts` (abstract `NotificationRepository`) and `src/repositories/telegram-notification.repository.ts`; verify `test/repositories/telegram-notification.spec.ts` asserts it calls Telegram with the bound bot token and chat id and propagates a `TELEGRAM_ERROR`.
- [x] 1.2 Create `src/testing/fakes.ts` with `InMemoryNotificationRepository` (records texts, optional failure); verify `test/repositories/fakes.spec.ts` covers recording and failing.

## 2. App wiring

- [x] 2.1 Create `src/app.ts` with `createApp({ notifications? })` and the context variable, make `src/index.ts` `export default createApp()`; verify `test/app.spec.ts` checks `GET /` still answers "Hello Hono!" and that an injected fake reaches `c.var.notifications`.
- [x] 2.2 Update `docs/architecture.md` (layering and folder table), `docs/coding-standards.md` (repository naming, services depend on abstract repositories) and `docs/ai-instructions.md` (new method in both the real class and the fake); verify they match the code.
- [x] 2.3 Run `openspec validate --all --strict`, `pnpm typecheck`, `pnpm build` and `pnpm test`; verify all pass.
