# Spec Delta

## Purpose

Lets an authorized caller send a build report or custom content to exactly one platform, with a key that can be limited to that platform.

## ADDED Requirements

### Requirement: One build endpoint per platform
The system SHALL accept POST `/notify/telegram/build`, `/notify/slack/build` and `/notify/discord/build` with the build report body of POST `/notify` (without `platforms`), send one message to that platform only, in that platform's markup, and answer status 200 with `data` `{ "sent": true, "platform": "<platform>" }`.

#### Scenario: Slack build report
- **WHEN** an authorized client sends a valid report to POST `/notify/slack/build`
- **THEN** one message is sent to Slack and none to the other platforms
- **AND** the response data is `{ "sent": true, "platform": "slack" }`

#### Scenario: Platforms field ignored
- **WHEN** the body also has `platforms` naming other platforms
- **THEN** it is ignored and only the path's platform receives the message

#### Scenario: Invalid report
- **WHEN** the body is invalid
- **THEN** the response status is 422 with `error.details` and nothing is sent

### Requirement: One custom endpoint per platform
The system SHALL accept POST `/notify/<platform>/custom` with `{ text }` and send the text, shown as written, to that platform only. POST `/notify/telegram/custom` SHALL also accept `format` "plain" or "html"; the Slack and Discord endpoints SHALL ignore `format` and never treat text as markup.

#### Scenario: Plain text
- **WHEN** an authorized client sends `{ "text": "use <b> & *x*" }` to POST `/notify/discord/custom`
- **THEN** one plain message with that text is sent to Discord only

#### Scenario: Telegram HTML
- **WHEN** a client sends `{ "text": "<b>x</b>", "format": "html" }` to POST `/notify/telegram/custom`
- **THEN** the text is sent to Telegram as markup

#### Scenario: Format on Slack
- **WHEN** a client sends `{ "text": "<b>x</b>", "format": "html" }` to POST `/notify/slack/custom`
- **THEN** the format is ignored and the text is sent as plain text

#### Scenario: Invalid text
- **WHEN** `text` is missing, empty, only spaces or longer than 4096 characters
- **THEN** the response status is 422 with `error.details` naming `text`

### Requirement: The platform must be configured
The system SHALL answer status 503 with code `NOT_CONFIGURED` and the message "Platform <platform> is not configured." when the endpoint's platform is not configured, without sending to any other platform.

#### Scenario: Slack not configured
- **WHEN** only Telegram is configured and a client sends a valid request to POST `/notify/slack/build`
- **THEN** the response status is 503 and `error.code` is `NOT_CONFIGURED`
- **AND** no message is sent

### Requirement: Delivery failures keep the platform's own error
The system SHALL answer a failed delivery with that platform's code (`TELEGRAM_ERROR`, `SLACK_ERROR` or `DISCORD_ERROR`) and status 502, with `Retry-After` when the platform rate limited.

#### Scenario: Rate limited
- **WHEN** Discord rate limits with retry_after 9 on POST `/notify/discord/build`
- **THEN** the response status is 502, `error.code` is `DISCORD_ERROR` and `Retry-After` is 9

### Requirement: The destination is fixed
The system SHALL ignore any body field that names a chat, channel, webhook or token.

#### Scenario: Extra fields
- **WHEN** the body has `chatId` and `webhookUrl`
- **THEN** they are ignored

### Requirement: Documented in OpenAPI
The system SHALL describe the six endpoints in the OpenAPI document under the tags Telegram, Slack and Discord, with the Bearer scheme and the responses 200, 401, 422, 502 and 503, and SHALL NOT list `platforms` on them or `format` on the Slack and Discord custom bodies.

#### Scenario: Paths present
- **WHEN** the OpenAPI document is read
- **THEN** `paths` contains the six endpoints, each requiring the Bearer scheme with those five responses
