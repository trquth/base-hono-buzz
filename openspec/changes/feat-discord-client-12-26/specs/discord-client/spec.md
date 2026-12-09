# Spec Delta

## Purpose

Posts a message to a Discord webhook with mentions disabled, escaping caller text and reporting failures without exposing the webhook URL.

## ADDED Requirements

### Requirement: Post to the webhook with mentions disabled
The system SHALL send a POST with a JSON body `{ "content": ..., "allowed_mentions": { "parse": [] } }` to the webhook URL, for plain text and for markup alike.

#### Scenario: Mention in text
- **WHEN** the plain message `@everyone *hi*` is sent
- **THEN** the request body is `{ "content": "@everyone \\*hi\\*", "allowed_mentions": { "parse": [] } }`

### Requirement: Plain text is shown as written
The system SHALL backslash-escape the Markdown characters `\ * _ ~ ` | > # [ ] ( )` in plain text.

#### Scenario: Markdown in plain text
- **WHEN** the plain message `[click](https://evil.dev)` is sent
- **THEN** the content is `\[click\]\(https://evil.dev\)`

### Requirement: Respect the 2000 character limit
The system SHALL shorten plain text, after escaping, to at most 2000 characters ending with "…", and SHALL send text marked as markup unchanged because the service has already fitted it.

#### Scenario: Long plain text
- **WHEN** plain text of 5000 characters is sent
- **THEN** the content is 2000 characters long and ends with "…"

### Requirement: Failures never expose the webhook URL
The system SHALL map a non-2xx answer, a network failure and a timeout to status 502 with code `DISCORD_ERROR` and the fixed message "Could not send the Discord message.", adding `retryAfterSeconds` (rounded up) when Discord answers 429 with `retry_after`.

#### Scenario: Rate limited
- **WHEN** the webhook answers 429 with `retry_after` 1.5
- **THEN** a 502 `DISCORD_ERROR` is thrown with `retryAfterSeconds` 2

#### Scenario: Other failure
- **WHEN** the webhook answers 404 or the network fails
- **THEN** a 502 `DISCORD_ERROR` is thrown with no extra fields and no URL

### Requirement: Only Discord's own webhook host
The system SHALL accept as a webhook only an https URL on `discord.com` or `discordapp.com` whose path starts with `/api/webhooks/`.

#### Scenario: Other host
- **WHEN** the URL is `https://discord.com.evil.example/api/webhooks/1/x` or uses http
- **THEN** it is not a Discord webhook URL
