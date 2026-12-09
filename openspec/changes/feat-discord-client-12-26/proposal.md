# Proposal

## Why

Discord is a notification platform the notifier must reach, through a webhook, with the same safety as the other clients, and without ever pinging @everyone or @here from caller text.

## What Changes

- Add `src/lib/discord.ts` (`sendDiscordMessage`, `escapeDiscord`, `isDiscordWebhookUrl`) and `DiscordNotificationRepository`.

## Capabilities

### New Capabilities
- `discord-client`: posting a message to a Discord webhook.

### Modified Capabilities

## Impact

- New `src/lib/discord.ts`, `src/repositories/discord-notification.repository.ts`, tests. No new dependency.
