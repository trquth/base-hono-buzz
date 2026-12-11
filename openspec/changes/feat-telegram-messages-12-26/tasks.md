# Tasks

## 1. Telegram client

- [x] 1.1 In `src/lib/telegram.ts` share the call and error mapping and add `sendTelegramMessage` (text or photo, parse mode, keyboard, returns `messageId`); verify `test/lib/telegram.spec.ts` covers method choice, parse modes, plain escaping, keyboard mapping, message id, 429 retry-after and no token in errors, and the existing `sendMessage` tests still pass.

## 2. Endpoint

- [x] 2.1 Add `src/schemas/telegram-message.schema.ts` (`telegramMessageSchema`: `botToken`, `chatId`, caption rule, button rule); verify `test/schemas/telegram-message.spec.ts`.
- [x] 2.2 Add `MessageRepository`, `TelegramMessageRepository`, `InMemoryMessageRepository` (`src/common/testing/fakes.ts`), and `messenger` in `AppEnv` and `AppDeps`; verify with `test/repositories/telegram-message.spec.ts`.
- [x] 2.3 Add `sendDirectMessage` in `src/services/telegram-message.service.ts`, `messageSentSchema` and `telegramDeliveryResponse` in `src/common/http/openapi.ts` and `src/routes/telegram-message.route.ts` mounted at `/notify/telegram`; verify `test/routes/telegram-message.spec.ts` covers every endpoint scenario (200, numeric and @channel chat id, photo and buttons, no echo, 422 bot token and chat id, 401, 502, Retry-After) and `test/common/http/openapi.spec.ts` the "Documented in OpenAPI" scenario.

## 3. Reuse

- [x] 3.1 Add `clients/buzz-client.ts` (`createBuzzClient`, `BuzzError`) and include `clients` in `tsconfig.json`; verify `test/clients/buzz-client.spec.ts` runs it against `createApp` for success, a per-message bot, 502 with `retryAfterSeconds`, 401, 422, and a network failure, and that no error message contains the key or the bot token.

## 4. Docs and gates

- [x] 4.1 Docs: update `README.md`, `docs/architecture.md`, `docs/ai-instructions.md` and `docs/coding-standards.md` (route, body, the caller-chosen bot and chat exception, client, never-log list); verify the documented paths and bodies match the code.
- [x] 4.2 Run `openspec validate --all --strict`, `pnpm typecheck && pnpm build` and `pnpm test`; verify all pass.
