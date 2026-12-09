# Spec Delta

## Purpose

Defines the shape of every HTTP response of the notifier, so clients can rely on a stable envelope and error codes, and unexpected failures never reveal internals.

## ADDED Requirements

### Requirement: Success envelope
The system SHALL answer successful requests with `{ "success": true, "data": ..., "message": ..., "timestamp": ... }`, where `message` is the body's own string `message` when it has one and "OK" otherwise, and `timestamp` is the response time as an ISO 8601 string.

#### Scenario: Health check
- **WHEN** a client sends GET `/health`
- **THEN** the response status is 200
- **AND** the body is `{ "success": true, "data": { "status": "ok", "version": "<version>" }, "message": "OK", "timestamp": "<ISO 8601>" }`

#### Scenario: Root answers like health
- **WHEN** a client sends GET `/`
- **THEN** the response has the same status and `data` as the GET `/health` response

#### Scenario: Body carries its own message
- **WHEN** a route answers with data that has the string field `message` "Saved."
- **THEN** the envelope `message` is "Saved."

#### Scenario: Health check needs no credentials
- **WHEN** a client sends GET `/health` without an Authorization header
- **THEN** the response status is 200

### Requirement: Failure envelope
The system SHALL answer failures with `{ "success": false, "error": { "code", "message" }, "timestamp" }`, where `code` is a stable `ErrorCode`, any extra fields of the error are included inside `error`, and `timestamp` is an ISO 8601 string.

#### Scenario: Known error
- **WHEN** a handler fails with status 502, code `TELEGRAM_ERROR` and `retryAfterSeconds` 30
- **THEN** the response status is 502
- **AND** `error` is `{ "code": "TELEGRAM_ERROR", "message": "Could not send the Telegram message.", "retryAfterSeconds": 30 }` and `timestamp` is an ISO 8601 string

### Requirement: Retry-After header
The system SHALL set the `Retry-After` response header to the number of seconds in `error.retryAfterSeconds` whenever a failure carries that field.

#### Scenario: Rate limited by Telegram
- **WHEN** a handler fails with `retryAfterSeconds` 30
- **THEN** the response has the header `Retry-After: 30`

#### Scenario: No retry hint
- **WHEN** a handler fails without `retryAfterSeconds`
- **THEN** the response has no `Retry-After` header

### Requirement: Framework errors get a stable code
The system SHALL map an HTTP error raised without an `ErrorCode` to one: 401 `UNAUTHORIZED`, 403 `FORBIDDEN`, 404 `NOT_FOUND`, any other 4xx `UNPROCESSABLE`, keeping its status.

#### Scenario: Unknown path
- **WHEN** a client sends GET `/nope`
- **THEN** the response status is 404 and `error.code` is `NOT_FOUND` with the message "Not found."

#### Scenario: Forbidden
- **WHEN** a handler raises an HTTP 403 without a code
- **THEN** the response status is 403 and `error.code` is `FORBIDDEN`

#### Scenario: Other client error
- **WHEN** a handler raises an HTTP 409 without a code
- **THEN** the response status is 409 and `error.code` is `UNPROCESSABLE`

### Requirement: Validation failures list every field
The system SHALL answer an invalid request body with status 422, code `VALIDATION_ERROR`, `error.details` listing every invalid field as `{ "field", "issue" }`, and `error.message` equal to the first issue.

#### Scenario: Two invalid fields
- **WHEN** a body is rejected because `status` and `runUrl` are invalid
- **THEN** the response status is 422 and `error.code` is `VALIDATION_ERROR`
- **AND** `error.details` has one entry for `status` and one for `runUrl`
- **AND** `error.message` equals the `issue` of the first entry

#### Scenario: Body is not JSON
- **WHEN** a request body cannot be parsed as JSON
- **THEN** the response status is 422 and `error.code` is `VALIDATION_ERROR`

### Requirement: Unexpected errors are hidden
The system SHALL answer an unexpected error, including an HTTP 5xx raised without an `ErrorCode`, with status 500, code `INTERNAL_ERROR` and the message "Something went wrong.", and SHALL log only errors that are not HTTP errors, with their stack.

#### Scenario: Handler throws
- **WHEN** a handler throws an error that is not an HTTP error
- **THEN** the response status is 500 and the message is "Something went wrong."
- **AND** the original error message is not in the response body
- **AND** the error is logged with its stack

#### Scenario: HTTP error is not logged
- **WHEN** a handler raises a known failure (an error with an `ErrorCode`)
- **THEN** nothing is logged
