# Spec Delta

## Purpose

Lets an authorized caller, typically a CI workflow, report a finished build and have a readable summary sent to the configured Telegram chat.

## ADDED Requirements

### Requirement: Accept a build report
The system SHALL accept POST `/notify` with a JSON body `{ status, repo, branch, commit, workflow, runUrl, message? }` and answer status 200 with `{ "success": true, "data": { "sent": true } }` after the message was sent.

#### Scenario: Successful build
- **WHEN** an authorized client sends POST `/notify` with status "success", repo "acme/app", branch "main", commit "0123456789abcdef", workflow "CI", runUrl "https://github.com/acme/app/actions/runs/1"
- **THEN** the response status is 200 and the body data is `{ "sent": true }`
- **AND** exactly one message is sent

#### Scenario: Optional note
- **WHEN** the body also has `message` "Deployed to staging"
- **THEN** the sent message contains "Deployed to staging"

### Requirement: Validate the report
The system SHALL reject a body with status 422 `VALIDATION_ERROR` unless `status` is one of "success", "failure" or "cancelled", `repo`, `branch`, `commit` and `workflow` are non-empty strings, `runUrl` is an https URL, and the lengths are within limits (repo, branch and workflow at most 200 characters, commit at most 64, message at most 1000, runUrl at most 500).

#### Scenario: Unknown status
- **WHEN** the body has status "done"
- **THEN** the response status is 422 and `error.details` has an entry for `status`
- **AND** no message is sent

#### Scenario: Missing and malformed fields
- **WHEN** the body lacks `repo` and has runUrl "not a url"
- **THEN** `error.details` has entries for both `repo` and `runUrl`

#### Scenario: Non-https run link
- **WHEN** the body has runUrl "http://example.com/run"
- **THEN** the response status is 422 and `error.details` has an entry for `runUrl`

#### Scenario: Too long
- **WHEN** `message` is 1001 characters long
- **THEN** the response status is 422 and `error.details` has an entry for `message`

### Requirement: Message content
The system SHALL send a plain-text message whose first line is an icon and label for the status ("✅ Build succeeded", "❌ Build failed" or "⚠️ Build cancelled"), followed by lines for the repository, branch, the first 7 characters of the commit, the workflow, the optional note and the run link.

#### Scenario: Failure message
- **WHEN** a report with status "failure" is accepted
- **THEN** the sent text starts with "❌ Build failed"
- **AND** it contains the repo, the branch, the 7-character commit, the workflow name and the run URL

#### Scenario: Short commit
- **WHEN** the commit is "0123456789abcdef"
- **THEN** the sent text contains "0123456" and not "0123456789"

### Requirement: Failures are reported, not hidden
The system SHALL answer status 502 with code `TELEGRAM_ERROR` when the message cannot be sent, and SHALL NOT answer 200 unless the message was sent.

#### Scenario: Telegram is down
- **WHEN** an authorized, valid request is sent and the notification channel fails with `TELEGRAM_ERROR`
- **THEN** the response status is 502 and `error.code` is `TELEGRAM_ERROR`

### Requirement: Caller cannot choose the destination
The system SHALL ignore any `chat_id`, `chatId`, `botToken` or similar field in the body, and SHALL send only to the configured chat.

#### Scenario: Extra fields
- **WHEN** the body also contains `chatId` "999"
- **THEN** the request is handled as if the field were absent, and the repository is not given it
