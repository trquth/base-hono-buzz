# Spec Delta

## Purpose

Gives the notifier a single, safe way to send a message to the configured Telegram chat through the Bot API, so routes never build Telegram requests or handle Telegram failures themselves.

## ADDED Requirements

### Requirement: Send a message to the configured chat
The system SHALL send a text message to the chat given by `TELEGRAM_CHAT_ID`, using the bot given by `TELEGRAM_BOT_TOKEN`, through the Bot API `sendMessage` method.

#### Scenario: Message is delivered
- **WHEN** a message "Build passed" is sent and Telegram answers `{ "ok": true }`
- **THEN** the send completes without error
- **AND** exactly one request is made to the Bot API `sendMessage` method for the configured bot, carrying the configured chat id and the text "Build passed"

#### Scenario: Caller cannot choose the bot or chat
- **WHEN** a message is sent
- **THEN** the bot token and chat id come only from the Worker bindings, never from the message text

### Requirement: Escape message text for HTML mode
The system SHALL send messages with Telegram HTML parse mode and SHALL escape `&`, `<` and `>` in the text so that it is shown exactly as given.

#### Scenario: Markup characters are shown literally
- **WHEN** the message "fix <b>&</b> bug" is sent
- **THEN** the text sent to Telegram is "fix &lt;b&gt;&amp;&lt;/b&gt; bug"
- **AND** the request uses parse mode "HTML"

### Requirement: Send caller-built HTML as is
The system SHALL, when asked to send a message as HTML, send the text exactly as given with parse mode "HTML" and without shortening it, so that the caller's markup stays intact. The caller is responsible for escaping every value it puts in the markup.

#### Scenario: Trusted markup is kept
- **WHEN** the HTML message `<b>Build failed</b> &amp; more` is sent as HTML
- **THEN** the text sent to Telegram is exactly `<b>Build failed</b> &amp; more`
- **AND** the request uses parse mode "HTML"

#### Scenario: HTML mode is never truncated
- **WHEN** an HTML message of 4000 characters is sent as HTML
- **THEN** the text sent to Telegram is unchanged and has no "…" added

### Requirement: Link previews are off
The system SHALL ask Telegram not to show a link preview for any message it sends.

#### Scenario: Plain and HTML messages
- **WHEN** a plain message and an HTML message are sent
- **THEN** both requests carry `disable_web_page_preview` true

### Requirement: Respect the Telegram length limit
The system SHALL shorten a message longer than 4096 characters instead of failing, so that the text sent to Telegram is at most 4096 characters and ends with "…" when shortened.

#### Scenario: Long message is truncated
- **WHEN** a message of 5000 characters is sent
- **THEN** the text sent to Telegram is at most 4096 characters long
- **AND** it ends with "…"

#### Scenario: Short message is untouched
- **WHEN** a message of 4096 characters or fewer is sent
- **THEN** the text sent to Telegram has no "…" added

#### Scenario: Escaping never cuts an entity in half
- **WHEN** a long message made of "<" characters is truncated
- **THEN** the text sent to Telegram contains no partial entity such as "&l" or "&lt" at its end

### Requirement: Report Telegram failures with a stable error
The system SHALL fail with HTTP status 502 and `ErrorCode` `TELEGRAM_ERROR`, and the message "Could not send the Telegram message.", when Telegram rejects the request or cannot be reached.

#### Scenario: Telegram rejects the request
- **WHEN** Telegram answers `{ "ok": false, "error_code": 400, "description": "Bad Request: chat not found" }`
- **THEN** the send fails with status 502, code `TELEGRAM_ERROR` and the message "Could not send the Telegram message."

#### Scenario: Telegram is rate limiting
- **WHEN** Telegram answers with `error_code` 429 and `parameters.retry_after` 30
- **THEN** the send fails with status 502 and code `TELEGRAM_ERROR`
- **AND** the error carries `retryAfterSeconds` 30

#### Scenario: Network failure or invalid response
- **WHEN** the request to Telegram throws, times out, or the response is not valid JSON
- **THEN** the send fails with status 502, code `TELEGRAM_ERROR` and the same message

### Requirement: Never expose the bot token
The system SHALL NOT include the bot token, or any URL containing it, in an error message, an error's extra fields or any log line.

#### Scenario: Failure leaks nothing
- **WHEN** a send fails for any reason
- **THEN** the error message and its extra fields do not contain the bot token
- **AND** nothing containing the token is written to the console
