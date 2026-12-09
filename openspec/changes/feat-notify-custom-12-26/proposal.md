# Proposal

## Why

`POST /notify` only sends the fixed build report. Callers also need to send their own message (a deploy note, an alert, a reminder) through the same bot, key and error contract, without a new service.

## What Changes

- Add `POST /notify/custom`, which sends the text the caller provides, as plain text or as Telegram HTML.
- It reuses the notification repository, the bearer key, the response envelopes and the OpenAPI helpers. `POST /notify` is unchanged.
- Swagger groups the two APIs as "Build notification (template)" and "Custom notification".

## Capabilities

### New Capabilities
- `notify-custom`: sending caller-provided content to the configured Telegram chat.

### Modified Capabilities

## Impact

- New `src/schemas/custom-notify.schema.ts`, `src/services/custom-notify.service.ts`, `src/routes/custom-notify.route.ts`; `src/app.ts`; OpenAPI tags; tests; `docs/architecture.md`, `docs/ai-instructions.md`, `README.md`.
- No new bindings and no new dependencies.
