# Spec Delta

## Purpose

Lets any repository report the result of its build to the notifier with a short reusable workflow call, without failing the build when the notification fails.

## ADDED Requirements

### Requirement: Reusable workflow
The system SHALL provide a workflow that other workflows call with `uses:` and a `status` input ("success", "failure" or "cancelled"), plus the secrets `NOTIFY_URL` and `NOTIFY_API_KEY`.

#### Scenario: Called after a build
- **WHEN** a caller workflow runs the notify workflow with status "success" after its build job
- **THEN** one POST is made to `<NOTIFY_URL>/notify` with the header `Authorization: Bearer <NOTIFY_API_KEY>`

### Requirement: Report content comes from the run
The system SHALL build the request body from the GitHub run context: repository, branch, commit SHA, workflow name and the URL of the run, plus the given status and an optional `message` input.

#### Scenario: Body fields
- **WHEN** the workflow runs in repository "acme/app" on branch "main" at commit "0123456789abcdef" with workflow name "CI"
- **THEN** the body has repo "acme/app", branch "main", commit "0123456789abcdef", workflow "CI" and a runUrl of the form `https://github.com/acme/app/actions/runs/<id>`

#### Scenario: Special characters
- **WHEN** a branch name or message contains quotes, backslashes or newlines
- **THEN** the body is still valid JSON carrying the value unchanged

### Requirement: Optional project details
The system SHALL accept the optional inputs `project`, `failed_stage` and `live_url`, add `project`, `failedStage` and `liveUrl` to the body only when they are not empty, and always add the actor that started the run as `actor`.

#### Scenario: Inputs given
- **WHEN** the workflow runs with project "Lexigram990", failed_stage "Build and test" and live_url "https://app.example.com" as user "dev"
- **THEN** the body has project "Lexigram990", failedStage "Build and test", liveUrl "https://app.example.com" and actor "dev"

#### Scenario: Inputs omitted
- **WHEN** none of the optional inputs is given
- **THEN** the body has no `project`, `failedStage` or `liveUrl` field

### Requirement: Optional platforms
The system SHALL accept the optional input `platforms`, a comma-separated list such as `telegram,slack`, and add it to the body as the array `platforms` only when it names at least one platform, ignoring spaces and empty items.

#### Scenario: Platforms given
- **WHEN** the workflow runs with platforms " slack , discord ,"
- **THEN** the body has `platforms` equal to `["slack", "discord"]`

#### Scenario: Platforms omitted
- **WHEN** platforms is empty or only separators
- **THEN** the body has no `platforms` field

### Requirement: Notification never fails the build
The system SHALL NOT fail the calling workflow run when the notification cannot be delivered, and SHALL report the HTTP status in the job log.

#### Scenario: Notifier is down
- **WHEN** the POST fails or returns a non-2xx status
- **THEN** the notify job finishes without failing the run
- **AND** the log shows the HTTP status and response body

### Requirement: Runs even after a failed build
The system SHALL send the notification whether the build succeeded, failed or was cancelled, when the caller invokes it with `if: always()`.

#### Scenario: Failed build
- **WHEN** the build job fails and the caller runs the notify job with `if: always()` and status "failure"
- **THEN** a "failure" report is sent

### Requirement: Secrets stay secret
The system SHALL pass `NOTIFY_API_KEY` and `NOTIFY_URL` only through secrets and environment variables, and SHALL NOT print them in the log or put them in a command line.

#### Scenario: Log output
- **WHEN** the workflow runs
- **THEN** the key does not appear in the command text or the log, and the URL is not echoed
