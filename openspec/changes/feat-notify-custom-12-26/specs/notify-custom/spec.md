# Spec Delta

## Purpose

Lets an authorized caller send its own message to the configured Telegram chat, as plain text or as Telegram HTML, without using the fixed build-report template.

## ADDED Requirements

### Requirement: Send a custom message
The system SHALL accept POST `/notify/custom` with a JSON body `{ text, format? }` and answer status 200 with `{ "success": true, "data": { "sent": true }, "message": "OK", "timestamp": ... }` after the message was sent to the configured chat.

#### Scenario: Plain text
- **WHEN** an authorized client sends `{ "text": "Deploy finished in 42s" }`
- **THEN** the response status is 200 and the body data is `{ "sent": true, "results": { ... } }` with one entry per platform
- **AND** exactly one message with the text "Deploy finished in 42s" is sent as plain text

#### Scenario: HTML format
- **WHEN** an authorized client sends `{ "text": "<b>Deploy</b> finished", "format": "html" }`
- **THEN** exactly one message is sent whose text is `<b>Deploy</b> finished`, as HTML

### Requirement: Validate text and format
The system SHALL reject a body with status 422 `VALIDATION_ERROR` and `error.details` unless `text` is a string of 1 to 4096 characters after trimming and `format`, when present, is "plain" or "html".

#### Scenario: Missing or empty text
- **WHEN** the body has no `text`, or `text` is empty or only spaces
- **THEN** the response status is 422 and `error.details` has an entry for `text`
- **AND** no message is sent

#### Scenario: Text length limit
- **WHEN** `text` is 4097 characters long
- **THEN** the response status is 422 and `error.details` has an entry for `text`

#### Scenario: Maximum length is accepted
- **WHEN** `text` is exactly 4096 characters long
- **THEN** the response status is 200

#### Scenario: Unknown format
- **WHEN** `format` is "markdown"
- **THEN** the response status is 422 and `error.details` has an entry for `format`

#### Scenario: Not JSON
- **WHEN** the body cannot be parsed as JSON
- **THEN** the response status is 422 and `error.code` is `VALIDATION_ERROR`

### Requirement: Plain text is shown as written
The system SHALL show plain text exactly as the caller wrote it, including characters such as `<`, `>` and `&`, and SHALL treat a missing `format` as "plain".

#### Scenario: Markup characters in plain text
- **WHEN** an authorized client sends `{ "text": "use <b> & </b> tags" }`
- **THEN** the message is sent as plain text so the characters are shown literally

### Requirement: HTML is sent as given
The system SHALL send text with format "html" unchanged, leaving the markup and its escaping to the caller, and SHALL NOT shorten it.

#### Scenario: Markup kept
- **WHEN** an authorized client sends format "html" and text `<a href="https://example.com">link</a> &amp; <code>x</code>`
- **THEN** the text sent is exactly that string

### Requirement: Same protection as the build notification
The system SHALL require the bearer key for POST `/notify/custom`, authenticate before validating or sending, and ignore any field that names a chat, bot or token.

#### Scenario: No credentials
- **WHEN** a client sends POST `/notify/custom` without a valid `Authorization` header, with a valid or an invalid body
- **THEN** the response status is 401 and `error.code` is `UNAUTHORIZED`
- **AND** no message is sent

#### Scenario: Destination cannot be chosen
- **WHEN** the body also contains `chatId` "999" and `botToken` "x"
- **THEN** the fields are ignored and the message goes to the configured chat only

### Requirement: Delivery failures are reported
The system SHALL answer status 502 with code `TELEGRAM_ERROR` when the message cannot be delivered, including when Telegram rejects malformed HTML, and SHALL NOT answer 200 unless the message was sent.

#### Scenario: Telegram rejects the message
- **WHEN** an authorized client sends valid input and the notification channel fails with `TELEGRAM_ERROR`
- **THEN** the response status is 502 and `error.code` is `TELEGRAM_ERROR`

### Requirement: Documented in OpenAPI
The system SHALL describe POST `/notify/custom` in the OpenAPI document, with the request body, the Bearer security scheme and the responses 200, 401, 422 and 502, under a tag separate from the build notification.

#### Scenario: Path present
- **WHEN** the OpenAPI document is read
- **THEN** its `paths` contain `/notify/custom` with a POST that requires the Bearer scheme and documents 200, 401, 422 and 502
