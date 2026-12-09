# Design

## Context

Builds on the repository seam, the contract helpers and the auth middleware from earlier changes. See proposal.md.

## Goals / Non-Goals

**Goals:**
- A thin route, a pure formatter, and a service that only talks to `NotificationRepository`.

**Non-Goals:**
- Formatted (HTML) text, deduplication, retries, other channels.

## Decisions

- **Route**: `zValidator('json', notifySchema, validationHook)`, then `selectTargets` and `deliver` over `notifyBuild(target, input)`, then `ok(c, { sent: true, results })` (see feat-notify-platforms-12-26).
- **Service**: `formatBuildMessage(input): string` is a pure function; `notifyBuild(repo, input)` formats and calls `repo.send(text)`. It does not catch errors; the repository's `TELEGRAM_ERROR` reaches `onError`.
- **Schema**: Zod object; unknown keys are stripped (so `chatId` is ignored, not an error), strings are trimmed, `runUrl` must be `https:`. Alternative: `.strict()`; rejected so callers can add fields without breaking CI.
- **Message layout** follows the Lexigram990 workflows (`base-nestjs-lexigram990-api/.github/workflows/deploy.yml`, `base-react-lexigram990/.github/workflows/ci.yml`): bold headline with emojis, emoji-labelled lines, a `<a>` run link, sent as HTML with link previews off. We keep our own fields (branch, short commit, workflow) and add `project`, `actor`, `liveUrl`, `failedStage`. A cancelled run reads as a failure with the outcome in the Job line, as in Lexigram990.
- **HTML is built only in the service**: `formatBuildMessage` escapes every value (`escapeHtml`, and `escapeHtmlAttribute` for the href) and the repository sends it with `{ markup: true }`. Field limits bound the message below 4096 characters, so HTML mode needs no truncation.
- **Optional new fields** keep the request backward compatible: the required fields are unchanged.

## Risks / Trade-offs

- [Plain text has no link formatting] → Telegram auto-links the run URL.
