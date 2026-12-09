# Design

## Context

Builds on the repository seam, the contract helpers and the auth middleware from earlier changes. See proposal.md.

## Goals / Non-Goals

**Goals:**
- A thin route, a pure formatter, and a service that only talks to `NotificationRepository`.

**Non-Goals:**
- Formatted (HTML) text, deduplication, retries, other channels.

## Decisions

- **Route**: `zValidator('json', notifySchema, validationHook)`, then `notifyBuild(c.var.notifications, input)`, then `ok(c, { sent: true })`.
- **Service**: `formatBuildMessage(input): string` is a pure function; `notifyBuild(repo, input)` formats and calls `repo.send(text)`. It does not catch errors; the repository's `TELEGRAM_ERROR` reaches `onError`.
- **Schema**: Zod object; unknown keys are stripped (so `chatId` is ignored, not an error), strings are trimmed, `runUrl` must be `https:`. Alternative: `.strict()`; rejected so callers can add fields without breaking CI.
- **Message layout** (one field per line, labels fixed): `✅ Build succeeded` / `Repo: …` / `Branch: …` / `Commit: abc1234` / `Workflow: …` / optional `Note: …` / `Run: <url>`. Plain text only, since the client escapes and sends it in HTML mode.

## Risks / Trade-offs

- [Plain text has no link formatting] → Telegram auto-links the run URL.
