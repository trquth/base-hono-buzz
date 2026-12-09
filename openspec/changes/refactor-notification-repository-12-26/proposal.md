# Proposal

## Why

Routes and services must not depend on Telegram directly. The project follows the repository-service pattern (as in the Passmoji API): services depend on an abstract repository, with a real implementation and an in-memory fake for tests. This change creates that seam before any route exists.

## What Changes

- Add the abstract `NotificationRepository` and its Telegram implementation, which delegates to the existing `sendMessage` in `src/lib/telegram.ts`.
- Add `InMemoryNotificationRepository` in `src/testing/fakes.ts`.
- Add `src/app.ts` with `createApp({ notifications? })`, which injects the repository per request; `src/index.ts` exports `createApp()`.
- No behavior change: no new route, same `GET /` response, same Telegram client behavior.

## Capabilities

### New Capabilities

### Modified Capabilities

## Impact

- New: `src/repositories/`, `src/testing/fakes.ts`, `src/app.ts`, tests. Changed: `src/index.ts`, `docs/architecture.md`, `docs/coding-standards.md`, `docs/ai-instructions.md`.
- `skip_specs: true`: no spec-level behavior changes.
