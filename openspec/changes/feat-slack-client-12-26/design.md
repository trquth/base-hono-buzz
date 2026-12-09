# Design

## Context

Mirrors `src/lib/telegram.ts`: built on `httpRequest`, one function per call, failures mapped to a fixed `AppError`.

## Goals / Non-Goals

**Goals:** a safe webhook client. **Non-Goals:** Slack Web API, blocks, threads, attachments.

## Decisions

- **Webhook, not bot token**: one secret, no scopes. The webhook answers the text `ok`, so the call uses `httpRequest` with `lenient` and the status decides.
- **mrkdwn escaping** is only `& < >` (Slack's control characters); the service writes the bold and link markup.
- **3000-character cap** for plain text keeps well inside Slack's limit; the service fits its own messages.
- **Host allow-list** so a mistaken secret cannot point the Worker at another host.

## Risks / Trade-offs

- [Slack changes webhook formats] → the allow-list is one function and is tested.
