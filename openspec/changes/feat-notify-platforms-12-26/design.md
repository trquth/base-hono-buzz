# Design

## Context

`NotificationRepository` abstracts one destination and services depend only on it. Telegram was the only implementation and was built from `TELEGRAM_*` in `createApp`. See proposal.md.

## Goals / Non-Goals

**Goals:**
- Slack and Discord behind the same abstraction, chosen per request from what the server configures.

**Non-Goals:**
- Bot-token APIs for Slack or Discord, threads, attachments, embeds, more platforms, per-request destinations.

## Decisions

- **Repository per platform** with `readonly platform`. `createNotifiers(env)` builds the configured ones; `createApp({ notifiers })` lets tests inject fakes. The context variable is `notifiers` (an array).
- **Webhooks for Slack and Discord**: one secret URL each, no OAuth. The URL host and path are checked, so a wrong value turns the platform off instead of making the Worker call an arbitrary host.
- **`selectTargets` and `deliver`** in `src/services/notify-targets.ts`: routes validate, select, deliver. `Promise.allSettled` keeps platforms independent. 200 when at least one sent, so partial outages do not make the build's Action step fail.
- **Single target keeps its own error**, so existing Telegram clients still see `TELEGRAM_ERROR` and `Retry-After`. Several failures use `NOTIFICATION_ERROR` with `error.platforms`, not `details`, which stays `{ field, issue }` for validation.
- **Rendering per platform** in the service (`formatBuildMessage(input, platform)`), sent with `{ markup: true }`; the client never builds markup. `html` of the custom route is Telegram-only and rejected up front for other targets.
- **Limits**: the message is fitted to the platform (note first, then free-text fields) so the run link survives escaping.
- **`httpRequest` option `lenient`**: webhooks answer an empty body (Discord) or `ok` (Slack), so a non-JSON body gives `data` undefined and the status decides.

- **Per-platform endpoints** `/notify/<platform>/build` and `/custom` live in feat-platform-routes-12-26 and reuse `selectPlatform`/`deliver` from this change.

## Risks / Trade-offs

- [A secret webhook URL leaks through an error] → clients map every failure to a fixed message; `HttpClientError` keeps no URL; tests assert absence.
- [Partial failure hidden behind 200] → `results` names each platform; callers that care read it.
- [Unset secrets on a platform] → treated as not configured, not an error.
