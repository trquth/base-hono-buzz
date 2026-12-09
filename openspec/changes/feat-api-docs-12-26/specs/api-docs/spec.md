# Spec Delta

## Purpose

Publishes an accurate OpenAPI description and Swagger UI of the notifier's HTTP API for people who integrate with it, while keeping them off unless the operator turns them on.

## ADDED Requirements

### Requirement: Docs are off unless enabled
The system SHALL answer GET `/docs` and GET `/docs-json` with status 404 and code `NOT_FOUND` unless the `SWAGGER_ENABLED` setting is exactly "true".

#### Scenario: Default
- **WHEN** `SWAGGER_ENABLED` is unset or "false" and a client sends GET `/docs-json`
- **THEN** the response status is 404 and `error.code` is `NOT_FOUND`

#### Scenario: Not disclosed with credentials
- **WHEN** `SWAGGER_ENABLED` is "false" and a client sends GET `/docs` with valid Basic credentials
- **THEN** the response status is 404

### Requirement: Docs are behind Basic auth
The system SHALL require HTTP Basic credentials equal to `SWAGGER_USER` and `SWAGGER_PASSWORD` for `/docs` and `/docs-json` when enabled, answer anything else with status 401 and a `WWW-Authenticate: Basic realm="Telegram Notifier API docs"` header, and fail closed when either value is empty.

#### Scenario: No credentials
- **WHEN** docs are enabled and a client sends GET `/docs` without an Authorization header
- **THEN** the response status is 401 and the `WWW-Authenticate` header is set

#### Scenario: Wrong credentials
- **WHEN** docs are enabled and a client sends wrong Basic credentials
- **THEN** the response status is 401

#### Scenario: Correct credentials
- **WHEN** docs are enabled and a client sends the configured Basic credentials to `/docs-json`
- **THEN** the response status is 200 and the body is an OpenAPI 3.1 document

#### Scenario: Swagger UI
- **WHEN** docs are enabled and a client sends the configured Basic credentials to `/docs`
- **THEN** the response status is 200 with an HTML page that loads `/docs-json`

#### Scenario: Credentials not configured
- **WHEN** docs are enabled but `SWAGGER_PASSWORD` is empty
- **THEN** every request to `/docs` and `/docs-json` answers 401

### Requirement: No login on localhost
The system SHALL serve `/docs` and `/docs-json` without asking for credentials when docs are enabled and the request URL's hostname is `localhost`, `127.0.0.1` or `[::1]`, and SHALL still require Basic auth for every other hostname.

#### Scenario: Local request
- **WHEN** docs are enabled and a client sends GET `http://localhost/docs-json` without credentials
- **THEN** the response status is 200

#### Scenario: Other hosts still need a login
- **WHEN** docs are enabled and a client sends GET `https://notifier.example.com/docs-json` without credentials
- **THEN** the response status is 401

#### Scenario: Disabled stays disabled locally
- **WHEN** `SWAGGER_ENABLED` is not "true" and a client sends GET `http://localhost/docs`
- **THEN** the response status is 404

#### Scenario: Look-alike hostnames
- **WHEN** docs are enabled and the hostname is `localhost.example.com` or `127.0.0.1.example.com`
- **THEN** the response status is 401

#### Scenario: Local login still works
- **WHEN** docs are enabled and a client sends the configured credentials to `http://localhost/docs-json`
- **THEN** the response status is 200

### Requirement: The document describes every route
The system SHALL describe GET `/`, GET `/health` and POST `/notify` in the OpenAPI document, including the request body of POST `/notify` generated from its validation schema, the success envelope, the failure envelope with the codes 401, 422 and 502, and the Bearer security scheme on POST `/notify` only.

#### Scenario: Routes present
- **WHEN** the document is read
- **THEN** its `paths` contain `/`, `/health` and `/notify`

#### Scenario: Request body matches validation
- **WHEN** the document is read
- **THEN** the POST `/notify` request body requires `status`, `repo`, `branch`, `commit`, `workflow` and `runUrl`, lists `status` as one of success, failure or cancelled, and marks `message` optional

#### Scenario: Security
- **WHEN** the document is read
- **THEN** POST `/notify` requires the Bearer scheme and GET `/health` requires none

#### Scenario: Error responses
- **WHEN** the document is read
- **THEN** POST `/notify` documents responses 200, 401, 422 and 502

### Requirement: The API itself is unchanged
The system SHALL keep the behavior of GET `/`, GET `/health` and POST `/notify`, including every status code, error code and response body, after documentation is added.

#### Scenario: Validation errors
- **WHEN** an authorized client sends POST `/notify` with an invalid body
- **THEN** the response is still 422 `VALIDATION_ERROR` with `error.details` for each invalid field

#### Scenario: Malformed JSON
- **WHEN** an authorized client sends POST `/notify` with a body that is not JSON
- **THEN** the response is still 422 `VALIDATION_ERROR`
