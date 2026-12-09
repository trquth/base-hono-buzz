# Proposal

## Why

Slack is a notification platform the notifier must reach, through an incoming webhook, with the same safety as the Telegram client: no leaked URL, no caller-built markup or mentions.

## What Changes

- Add `src/lib/slack.ts` (`sendSlackMessage`, `escapeSlack`, `isSlackWebhookUrl`) and `SlackNotificationRepository`.

## Capabilities

### New Capabilities
- `slack-client`: posting a message to a Slack incoming webhook.

### Modified Capabilities

## Impact

- New `src/lib/slack.ts`, `src/repositories/slack-notification.repository.ts`, tests. No new dependency.
