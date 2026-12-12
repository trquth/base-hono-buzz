# Proposal

## Why

Sending yourself a message from a project that has its own Telegram bot should need only that bot's token and the content (text, photo, buttons): the owner's chat is already known to the server (`TELEGRAM_CHAT_ID`), and `POST /notify/telegram/messages` makes the caller repeat a chat id.

## What Changes

- Add `POST /notify/telegram/me` with the body of `POST /notify/telegram/messages` minus `chatId`: `{ botToken, text, parseMode?, photoUrl?, buttons? }`. It sends that dynamic content with the caller's bot to the server's own `TELEGRAM_CHAT_ID`; no chat can be passed.
- It shares the content schema fields and `sendDirectMessage` with the messages route, and reuses the `messenger` (`MessageRepository`), the bearer key, the response envelopes and the OpenAPI helpers.

## Capabilities

### New Capabilities
- `me-notify`: sending dynamic Telegram content (HTML, MarkdownV2 or plain text, photo, inline buttons) with the caller's bot to the owner's configured chat.

### Modified Capabilities

## Impact

- New `src/schemas/me-notify.schema.ts`, `src/services/me-notify.service.ts`, `src/routes/me-notify.route.ts`; `src/schemas/telegram-message.schema.ts` (shared content fields); `src/app.ts`; tests; `docs/architecture.md`, `docs/ai-instructions.md`, `README.md`.
- No new bindings, secrets or error codes.
