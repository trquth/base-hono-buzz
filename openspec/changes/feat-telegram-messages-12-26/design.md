# Design

## Context

Buzz has one bot (`TELEGRAM_BOT_TOKEN`/`TELEGRAM_CHAT_ID`), one key (`NOTIFY_API_KEY`) and a client that sends HTML text without buttons or photos. Other projects send HTML or MarkdownV2 text, photos with captions and multi-row inline keyboards with their own bots, and receive button presses on their own webhooks. See proposal.md.

## Goals / Non-Goals

**Goals:** one endpoint that covers text, photo and keyboard messages for any bot and chat, with no per-project config in buzz; reuse of the Telegram client and its token-free error mapping; a client to copy.

**Non-Goals:** receiving updates, `answerCallbackQuery`, editing messages, setting webhooks; a registry of projects, bots or chats; per-project keys; changing the other `/notify` routes; publishing the client as a package.

## Decisions

- **Path `/notify/telegram/messages`**, beside `/notify/telegram/build` and `/custom`, so `app.use('/notify/*', authMiddleware)` already guards it with `NOTIFY_API_KEY`.
- **Caller-chosen bot and chat.** `botToken` (`<id>:<secret>`) and `chatId` (numeric, or `@channel_name`; a JSON number becomes a string) are validated by `telegramMessageSchema` with fixed issue messages, so a rejected token is never echoed. Alternative: an `APPS_CONFIG` registry with per-app keys and named chats; rejected because it ties buzz to specific projects and needs a secret change per project.
- **Repository:** abstract `MessageRepository` (`send(message): Promise<{ messageId }>`) with `TelegramMessageRepository` and `InMemoryMessageRepository`, rather than widening `NotificationRepository`, whose `send` returns nothing and is bound to buzz's bot. `createApp` sets `c.var.messenger(credentials)`; tests replace it via `deps.messenger`.
- **Client:** `src/lib/telegram.ts` gains `sendTelegramMessage(credentials, message)` choosing `sendMessage` or `sendPhoto`, adding `parse_mode` (plain text is HTML-escaped and sent as HTML), `disable_web_page_preview` (text only), `reply_markup.inline_keyboard`, and returning `result.message_id`. The error mapping is shared with `sendMessage`: a wrong token or chat is 502 `TELEGRAM_ERROR` with a fixed message.
- **Caption limit** is a cross-field rule in the schema (`superRefine`), so it is part of validation and documented.
- **Reusable client** `clients/buzz-client.ts` depends on nothing but `fetch`; `botToken` is set once on the client and can be overridden per message; errors redact both the API key and the bot token. It is type-checked and tested here against `createApp`. `tsconfig.json` includes `clients`.

## Risks / Trade-offs

- [Holders of `NOTIFY_API_KEY` can send with any bot to any chat] → the key is already a full-trust secret for `/notify`; buzz only relays with a token the caller already has.
- [Bot tokens in request bodies] → never logged, echoed or returned; validation messages are fixed; Telegram URLs (which embed the token) stay inside `httpRequest`, whose errors carry no URL.
- [Caller-owned markup] → acceptable only because the bearer key is required; malformed markup gives 502 `TELEGRAM_ERROR` without Telegram's description.
- [Copied client drifts] → it is small and versioned here; projects re-copy on change.

## Migration Plan

1. Release buzz; no new secret is needed.
2. In each project: copy `clients/buzz-client.ts`, set buzz's URL and `NOTIFY_API_KEY` as secrets, and send through it with the project's own bot token. Rollback: call Telegram directly again; buzz needs no rollback.
