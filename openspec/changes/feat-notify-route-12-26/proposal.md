# Proposal

## Why

The GitHub Action needs one endpoint to report a finished build. The route validates the report, turns it into a readable message and sends it through the notification repository.

## What Changes

- Add `POST /notify` with a Zod schema, a service that formats and sends the message, and a thin route.
- Messages are plain text with a status icon, repo, branch, short commit, workflow and run link.

## Capabilities

### New Capabilities
- `notify-route`: accepting a build report and notifying the chat.

### Modified Capabilities

## Impact

- `src/schemas/notify.schema.ts`, `src/services/notify.service.ts`, `src/routes/notify.route.ts`, `src/app.ts`, tests, `docs/architecture.md`, `README.md`.
