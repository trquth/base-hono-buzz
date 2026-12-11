# Spec Delta

## Purpose

Lets any project send a Telegram message with dynamic content (text, photo, inline buttons) through buzz with its own bot to any chat, so presses on those buttons still reach its own webhook, with no per-project config in buzz; and gives projects a client to reuse.

## ADDED Requirements

### Requirement: Send a Telegram message to any chat
The system SHALL accept POST `/notify/telegram/messages`, send one Telegram message with the bot in `botToken` to `chatId`, with link previews off, and answer status 200 with `data` `{ "sent": true, "messageId": <Telegram message id> }`. The response SHALL NOT contain the bot token or the chat id.

#### Scenario: HTML message
- **WHEN** a client with `NOTIFY_API_KEY` sends `{ "botToken": "123456789:AAbbccddeeffgghhiijjkkllmmnnoo", "chatId": "-1001234567890", "text": "<b>Hello</b>" }` to POST `/notify/telegram/messages`
- **THEN** one message is sent with that bot to that chat, with parse mode HTML and link previews off
- **AND** the response status is 200 with data `{ "sent": true, "messageId": 42 }` when Telegram returns message id 42

#### Scenario: Numeric chat id and channel name
- **WHEN** `chatId` is the JSON number `-42` or the string `"@my_channel"`
- **THEN** the message is sent to chat `-42` or `@my_channel`

#### Scenario: Nothing echoed
- **WHEN** a message is sent
- **THEN** the response body contains neither the bot token nor the chat id

### Requirement: Bot and chat
The system SHALL require `botToken` matching `<1 to 20 digits>:<20 to 80 of A-Z, a-z, 0-9, _, ->` and `chatId` as an integer, a string of an optional `-` and 1 to 20 digits, or `@` followed by a letter and 3 to 31 of letters, digits or `_`. A validation message SHALL NOT contain the submitted token.

#### Scenario: Malformed bot token
- **WHEN** `botToken` is missing or `"not-a-token"`
- **THEN** the response status is 422 with code `VALIDATION_ERROR`, `error.details` naming `botToken`, no part of the token in the body, and nothing is sent

#### Scenario: Malformed chat id
- **WHEN** `chatId` is missing, `"abc"` or `1.5`
- **THEN** the response status is 422 with code `VALIDATION_ERROR` and `error.details` `[{ "field": "chatId", "issue": "Must be a numeric chat id or an @channel name." }]`

### Requirement: Text and parse mode
The system SHALL accept `text` (trimmed, 1 to 4096 characters) and `parseMode` `HTML` (default), `MarkdownV2` or `plain`. `HTML` and `MarkdownV2` text SHALL be sent as given; `plain` text SHALL be shown exactly as written. Unknown keys SHALL be ignored.

#### Scenario: Plain text
- **WHEN** a client sends `{ "text": "a < b & c", "parseMode": "plain" }` with a valid bot and chat
- **THEN** the chat shows `a < b & c` exactly

#### Scenario: Invalid body
- **WHEN** `text` is missing or empty, or `parseMode` is not an allowed value, or the body is not JSON
- **THEN** the response status is 422 with code `VALIDATION_ERROR` and `error.details`, and nothing is sent

### Requirement: Photo
The system SHALL accept an optional `photoUrl` (https, at most 500 characters); with it the message SHALL be a photo whose caption is `text`, and `text` SHALL be at most 1024 characters.

#### Scenario: Caption too long
- **WHEN** the body has `photoUrl` and `text` longer than 1024 characters
- **THEN** the response status is 422 with code `VALIDATION_ERROR`, `error.details` naming `text`, and nothing is sent

### Requirement: Inline buttons
The system SHALL accept optional `buttons`: 1 to 10 rows of 1 to 8 buttons, each with `text` of 1 to 64 characters and exactly one of `callbackData` (1 to 64 bytes) or an https `url`, sent as the message's inline keyboard in order.

#### Scenario: MarkdownV2 photo with buttons
- **WHEN** a client sends `{ "text": "*Hi*", "parseMode": "MarkdownV2", "photoUrl": "https://example.com/a.png", "buttons": [[{ "text": "Yes", "callbackData": "yes" }, { "text": "Open", "url": "https://example.com" }]] }` with a valid bot and chat
- **THEN** a photo is sent with caption `*Hi*` in MarkdownV2 and one row of those two buttons

#### Scenario: Invalid button
- **WHEN** a button has both `callbackData` and `url`, or neither, or `url` is not https
- **THEN** the response status is 422 with code `VALIDATION_ERROR` and nothing is sent

### Requirement: Bearer key
The system SHALL require `Authorization: Bearer <NOTIFY_API_KEY>` before validating or sending; anything else SHALL answer 401 with code `UNAUTHORIZED` and message "Invalid or missing API key.".

#### Scenario: Missing key
- **WHEN** a client sends POST `/notify/telegram/messages` without an Authorization header
- **THEN** the response status is 401 with code `UNAUTHORIZED` and message "Invalid or missing API key." and nothing is sent

### Requirement: Delivery failure
The system SHALL answer 502 with code `TELEGRAM_ERROR` and message "Could not send the Telegram message." when Telegram rejects the message (including an unknown bot token or chat) or cannot be reached, with `error.retryAfterSeconds` and the `Retry-After` header when Telegram answers 429 with `retry_after`. No response, error or log SHALL contain the bot token, chat id or the caller's text.

#### Scenario: Telegram rejects the token
- **WHEN** Telegram answers `{ "ok": false, "error_code": 401 }`
- **THEN** the response status is 502 with code `TELEGRAM_ERROR` and message "Could not send the Telegram message." and no bot token in the body

#### Scenario: Rate limited
- **WHEN** Telegram answers 429 with `parameters.retry_after` 7
- **THEN** the response status is 502 with code `TELEGRAM_ERROR`, `error.retryAfterSeconds` 7 and header `Retry-After: 7`

### Requirement: Documented in OpenAPI
The system SHALL document POST `/notify/telegram/messages` in `/docs-json` under the tag "Telegram messages", with the `Bearer` security scheme, its body schema and the 200, 401, 422 and 502 responses.

#### Scenario: Listed in the document
- **WHEN** the docs are enabled and a client reads GET `/docs-json` from localhost
- **THEN** the document has the path `/notify/telegram/messages` with method post, tag "Telegram messages" and security `Bearer`

### Requirement: Reusable client
The system SHALL provide `clients/buzz-client.ts`, using only `fetch`, whose `createBuzzClient({ baseUrl, apiKey, botToken }).sendTelegramMessage(message)` posts to POST `/notify/telegram/messages`, resolves to `{ messageId }` and otherwise throws `BuzzError` with `status`, `code` (or `NETWORK_ERROR`) and `retryAfterSeconds`. No error message SHALL contain the API key or the bot token.

#### Scenario: Per-message bot
- **WHEN** a message carries its own `botToken`
- **THEN** that bot sends it instead of the client's

#### Scenario: Send through the client
- **WHEN** a project calls `sendTelegramMessage({ chatId: "-2", text: "hi" })` with a valid key
- **THEN** it resolves to `{ messageId }` from the response

#### Scenario: Rate limited through the client
- **WHEN** buzz answers 502 `TELEGRAM_ERROR` with `retryAfterSeconds` 7
- **THEN** the client throws `BuzzError` with status 502, code `TELEGRAM_ERROR` and `retryAfterSeconds` 7
