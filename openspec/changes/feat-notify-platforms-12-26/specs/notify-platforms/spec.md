# Spec Delta

## Purpose

Sends a notification to one or more chat platforms (Telegram, Slack, Discord) that the server has configured, and reports the outcome for each.

## ADDED Requirements

### Requirement: Platforms are configured on the server
The system SHALL treat a platform as configured when its secrets are set: Telegram needs a bot token and a chat id; Slack needs an https webhook URL on `hooks.slack.com` under `/services/`; Discord needs an https webhook URL on `discord.com` or `discordapp.com` under `/api/webhooks/`. A platform whose secrets are missing, empty or not of that form SHALL be treated as not configured.

#### Scenario: Only some secrets set
- **WHEN** only the Slack webhook URL is set
- **THEN** only Slack is configured

#### Scenario: Webhook on another host
- **WHEN** the Slack webhook URL is `https://evil.example/services/T/B/x`
- **THEN** Slack is not configured

### Requirement: Choose the platforms
The system SHALL accept the optional field `platforms` (1 to 3 of "telegram", "slack", "discord") on POST `/notify` and POST `/notify/custom`, send to those platforms only, and send to every configured platform when it is omitted. Naming a platform twice SHALL send once.

#### Scenario: Omitted
- **WHEN** Telegram and Slack are configured and `platforms` is omitted
- **THEN** one message is sent to each

#### Scenario: Named
- **WHEN** all three are configured and `platforms` is ["slack"]
- **THEN** one message is sent to Slack and none to the others

#### Scenario: Not configured
- **WHEN** `platforms` names a platform that is not configured
- **THEN** the response status is 422 with `error.details` naming `platforms`, and nothing is sent

#### Scenario: Invalid value
- **WHEN** `platforms` is empty, has an unknown name or has more than 3 items
- **THEN** the response status is 422 with `error.details` naming `platforms`

#### Scenario: Nothing configured
- **WHEN** no platform is configured
- **THEN** the response status is 503 and `error.code` is `NOT_CONFIGURED`

### Requirement: The destination is fixed
The system SHALL NOT let a request choose a chat, channel, webhook or token; such fields are ignored.

#### Scenario: Extra fields
- **WHEN** the body also has `chatId`, `webhookUrl` and `botToken`
- **THEN** they are ignored and the message goes to the configured destinations

### Requirement: Report each platform
The system SHALL answer status 200 with `data` `{ "sent": true, "results": { "<platform>": "sent" | "failed" } }` when at least one platform sent, with an entry for every target, and SHALL still send to the other platforms when one fails.

#### Scenario: All sent
- **WHEN** both targets succeed
- **THEN** `data.results` is `{ "telegram": "sent", "slack": "sent" }`

#### Scenario: One fails
- **WHEN** Slack fails and Telegram succeeds
- **THEN** the response status is 200 and `data.results` is `{ "telegram": "sent", "slack": "failed" }`

### Requirement: Report total failure
The system SHALL, when every target failed, rethrow the error of the only target when there is one (so `TELEGRAM_ERROR`, `SLACK_ERROR` or `DISCORD_ERROR` and any `Retry-After` are kept), and otherwise answer status 502 with `NOTIFICATION_ERROR` and `error.platforms` listing `{ platform, code }` for each target. No error SHALL contain a token or webhook URL.

#### Scenario: Single target
- **WHEN** only Discord is targeted and it answers 429 with retry_after 7
- **THEN** the response status is 502, `error.code` is `DISCORD_ERROR` and the `Retry-After` header is 7

#### Scenario: Several targets
- **WHEN** Telegram and Slack are targeted and both fail
- **THEN** the response status is 502, `error.code` is `NOTIFICATION_ERROR` and `error.platforms` lists both codes

### Requirement: Documented in OpenAPI
The system SHALL describe `platforms`, the `results` field and the delivery errors in the OpenAPI document.

#### Scenario: Response schema
- **WHEN** the OpenAPI document is read
- **THEN** the 200 response of both notify routes has `results` and the 502 response lists the delivery codes
