# Design

## Context

`POST /notify` builds an HTML message from a structured report and sends it through `NotificationRepository.send(text, { html })`. The client already escapes plain text and sends HTML as given. See proposal.md.

## Goals / Non-Goals

**Goals:**
- A second route that reuses every existing layer; no new repository method, binding or dependency.

**Non-Goals:**
- A template engine or stored templates, scheduling, choosing the chat, a reusable GitHub workflow for custom content.

## Decisions

- **`POST /notify/custom`** sits next to `POST /notify`, so the existing `app.use('/notify/*', authMiddleware)` protects it; a test proves it rather than assuming it.
- **Body `{ text, format? }`**: `text` 1 to 4096 characters (trimmed), `format` `plain` (default) or `html`. The raw cap keeps HTML within Telegram's limit (raw length is an upper bound of the parsed length), so HTML mode is never truncated. Unknown keys are stripped, so a caller cannot pick the chat.
- **Service** `notifyCustom(notifications, input)` calls `send(input.text, { html: input.format === 'html' })`. Plain text goes through the client's escaping, so it is shown literally.
- **HTML trust boundary**: with `format: "html"` the caller owns the markup. This is acceptable because only holders of the bearer key reach the route. Malformed HTML makes Telegram answer 400, which the client maps to the fixed 502 `TELEGRAM_ERROR` (Telegram's description is never forwarded). Alternative: structured blocks built and escaped by the service; rejected as a larger schema for no current need.
- **OpenAPI tags**: `Build notification (template)` and `Custom notification`, so Swagger groups the two APIs.

## Risks / Trade-offs

- [A caller sends broken HTML and only sees a generic 502] → Documented in the OpenAPI description; `plain` is the default.
- [HTML from a leaked key could add misleading links] → Same trust level as the build route; rotate the key to revoke.
