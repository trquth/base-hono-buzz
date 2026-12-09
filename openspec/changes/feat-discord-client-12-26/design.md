# Design

## Context

Mirrors `src/lib/telegram.ts` and `src/lib/slack.ts`: built on `httpRequest`, failures mapped to a fixed `AppError`.

## Goals / Non-Goals

**Goals:** a safe webhook client. **Non-Goals:** the bot API, embeds, files, threads.

## Decisions

- **`allowed_mentions: { parse: [] }` always**: caller text can contain `@everyone`; disabling parsing makes a ping impossible, independent of escaping.
- **Webhook success is 204 with no body**, so the call uses `lenient`; a 429 body carries `retry_after`, which becomes `retryAfterSeconds`.
- **Backslash escaping** of Markdown specials for plain text; the service writes bold and the `[text](<url>)` link, the angle brackets suppressing the link embed.
- **Fit before send**: the service shortens the note and fields so the link survives; the client only truncates plain text.

## Risks / Trade-offs

- [Heavy escaping inflates text] → the service tries note, then field caps, before a last-resort cut.
