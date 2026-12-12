# Spec Delta

## Purpose

Lets an authorized caller send a short plain-text message with its own Telegram bot to the owner's configured chat, without choosing the chat.

## ADDED Requirements

### Requirement: Send dynamic content to me with my bot
The system SHALL accept POST `/notify/telegram/me` with the body of POST `/notify/telegram/messages` without `chatId` (`{ botToken, text, parseMode?, photoUrl?, buttons? }`), send it as a direct message with the caller's bot to the server's `TELEGRAM_CHAT_ID`, and answer 200 with `{ "sent": true, "messageId": <number> }`. `parseMode` defaults to `HTML`; `HTML` and `MarkdownV2` are sent as given and `plain` is shown as written.

#### Scenario: HTML text
- **WHEN** an authorized client sends `{ "botToken": "<valid token>", "text": "<b>Deploy</b> done" }`
- **THEN** the response status is 200 and `data` is `{ "sent": true, "messageId": 1 }`
- **AND** exactly one message with the text `<b>Deploy</b> done` and parse mode `HTML` is sent with that bot to the configured chat

#### Scenario: Photo with buttons
- **WHEN** an authorized client sends `text`, a https `photoUrl` and `buttons` with a callback button and a url button
- **THEN** the response status is 200 and one photo with the text as caption and that inline keyboard is sent to the configured chat

### Requirement: Validate content
The system SHALL answer 422 `VALIDATION_ERROR` with `error.details` unless the body follows the same rules as POST `/notify/telegram/messages`: `botToken` is a Telegram bot token (`<bot id>:<secret>`), `text` has 1 to 4096 characters (at most 1024 with `photoUrl`), `parseMode` is `HTML`, `MarkdownV2` or `plain`, `photoUrl` is https, and each button has exactly one of `callbackData` or `url`. Validation messages SHALL NOT contain the token.

#### Scenario: Missing or malformed token
- **WHEN** `botToken` is missing or is not a bot token
- **THEN** the response status is 422 and `error.details` has an entry for `botToken`
- **AND** no message is sent

#### Scenario: Caption too long
- **WHEN** `photoUrl` is given and `text` has 1025 characters
- **THEN** the response status is 422 and `error.details` has an entry for `text`

#### Scenario: Invalid button
- **WHEN** a button has neither `callbackData` nor `url`
- **THEN** the response status is 422 and no message is sent

### Requirement: Destination cannot be chosen
The system SHALL require the bearer key, authenticate before validating or sending, and ignore any field that names a chat or platform (such as `chatId`). The bot token, the chat id and the text SHALL NOT appear in any response or log.

#### Scenario: No credentials
- **WHEN** a client sends POST `/notify/telegram/me` without a valid `Authorization` header
- **THEN** the response status is 401 and `error.code` is `UNAUTHORIZED`
- **AND** no message is sent

#### Scenario: Destination fields ignored
- **WHEN** the body also contains `chatId` or `platforms`
- **THEN** the fields are ignored and the message goes to the configured chat only

### Requirement: Failures are reported
The system SHALL answer 503 `NOT_CONFIGURED` when `TELEGRAM_CHAT_ID` is unset or empty, and 502 `TELEGRAM_ERROR` when Telegram does not accept the message.

#### Scenario: No chat configured
- **WHEN** `TELEGRAM_CHAT_ID` is unset
- **THEN** the response status is 503 and `error.code` is `NOT_CONFIGURED`
- **AND** no message is sent

#### Scenario: Telegram rejects the message
- **WHEN** an authorized client sends valid input and Telegram fails with `TELEGRAM_ERROR`
- **THEN** the response status is 502 and `error.code` is `TELEGRAM_ERROR`

### Requirement: Documented in OpenAPI
The system SHALL describe POST `/notify/telegram/me` in the OpenAPI document under the tag "Notify me", with the Bearer scheme and responses 200, 401, 422, 502 and 503.

#### Scenario: Path present
- **WHEN** the OpenAPI document is read
- **THEN** its `paths` contain `/notify/telegram/me` with a POST that requires the Bearer scheme
