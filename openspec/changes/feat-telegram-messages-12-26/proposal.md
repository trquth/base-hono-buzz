# Proposal

## Why

Several projects run their own Telegram bot and each call the Telegram Bot API themselves, each with its own token handling and error mapping. Buzz should send any Telegram message for them, with dynamic content (HTML or MarkdownV2 text, a photo, inline buttons), to any chat and with the caller's own bot, so presses on its buttons still reach that bot's webhook. Nothing about a particular project may live in buzz: a new project needs no buzz config or code change.

## What Changes

- Add `POST /notify/telegram/messages`, protected by `NOTIFY_API_KEY` like every `/notify` route: sends one Telegram message with the bot in `botToken` to `chatId`. Body: text in `HTML` (default), `MarkdownV2` or `plain`, an optional https `photoUrl` (the text becomes its caption) and optional inline keyboard `buttons` (`callbackData` or https `url`). Link previews are off. Answer: `{ sent: true, messageId }`; the bot token and chat id are never echoed.
- `src/lib/telegram.ts` gains `sendTelegramMessage` (text or photo, parse mode, keyboard, message id) sharing the token-free error mapping.
- `clients/buzz-client.ts`: a dependency-free TypeScript client (`createBuzzClient({ baseUrl, apiKey, botToken }).sendTelegramMessage({ chatId, ... })`) for projects to copy; it returns the message id and throws `BuzzError` with the stable `code`, status and `retryAfterSeconds`, never with the key or token in its message.
- No new secret or binding. Existing `/notify` routes, the GitHub workflows and buzz's own bot are unchanged.

## Capabilities

### New Capabilities
- `telegram-messages`: send a Telegram message with the caller's bot to any chat, and the client to call it.

### Modified Capabilities

## Impact

- New: `src/schemas/telegram-message.schema.ts`, `src/repositories/message.repository.ts`, `src/repositories/telegram-message.repository.ts`, `src/services/telegram-message.service.ts`, `src/routes/telegram-message.route.ts`, `clients/buzz-client.ts`.
- Changed: `src/lib/telegram.ts` (photo, parse mode, keyboard, message id), `src/app.ts`, `src/common/testing/fakes.ts`, `src/common/http/openapi.ts`, `src/schemas/notify.schema.ts` (export `httpsUrl`), `tsconfig.json` (include `clients`).
- Security: this route lets a holder of `NOTIFY_API_KEY` choose the bot and chat, the one exception to "a caller never chooses a bot or chat". The token is a secret in transit: never logged, echoed or put in an error.
- Docs: `README.md`, `docs/architecture.md`, `docs/ai-instructions.md`, `docs/coding-standards.md`.
