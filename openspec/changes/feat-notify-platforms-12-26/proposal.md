# Proposal

## Why

The notifier only sends to Telegram. Teams also use Slack and Discord, and a build result should reach whichever chats they use, from the same API and Action, without callers choosing destinations.

## What Changes

- Add Slack and Discord next to Telegram. Each platform is configured on the server by its secrets (Telegram: bot token and chat id; Slack and Discord: an incoming webhook URL).
- Both notify routes accept an optional `platforms` list. Omitted means every configured platform.
- A request fans out to its targets; one failing platform never blocks the others. The answer lists the result per platform.
- Failures keep their own codes, with `NOTIFICATION_ERROR` when several targets all failed and `NOT_CONFIGURED` when none is configured.

## Capabilities

### New Capabilities
- `notify-platforms`: choosing the configured platforms, delivering to all of them and reporting each result.

### Modified Capabilities

## Impact

- New `src/common/notify/`, `src/services/notify-targets.ts`; `src/app.ts` (`notifiers`), routes, schemas, OpenAPI, `cloudflare.config.ts`, `.env.example`, the workflow, tests, docs and README.
- New secrets `SLACK_WEBHOOK_URL` and `DISCORD_WEBHOOK_URL`; no new dependencies.
