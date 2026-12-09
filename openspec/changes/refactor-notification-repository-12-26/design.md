# Design

## Context

`src/lib/telegram.ts` exports `sendMessage(creds, text)`. The Worker has no DI container, so injection is done with a Hono context variable. See proposal.md.

## Goals / Non-Goals

**Goals:**
- Services depend on `NotificationRepository` only; swapping the channel or faking it needs no service change.

**Non-Goals:**
- A second channel, persistence, or any new HTTP behavior.

## Decisions

- **Abstract class, not interface**: `abstract class NotificationRepository { abstract send(text: string): Promise<void> }`, matching the Passmoji API where the abstract class is both the type and the token.
- **Thin Telegram repository**: it only binds `{ botToken, chatId }` and calls `sendMessage`; escaping, truncation and error mapping stay in `src/lib/telegram.ts`, so the `telegram-client` spec is untouched.
- **Injection**: `createApp(deps?)` adds a middleware that sets `c.var.notifications` to `deps.notifications` or a new `TelegramNotificationRepository` built from `c.env` (one per request, no module state). Tests pass the fake.
- **Fake**: `InMemoryNotificationRepository` records `sent: string[]` and can be given an error to throw, so route tests cover failures.

## Risks / Trade-offs

- [One class for one method looks heavy] → It is the seam the services and tests need; more methods (e.g. richer messages) go here.
