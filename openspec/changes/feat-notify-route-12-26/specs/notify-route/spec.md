# Spec Delta

## Purpose

Lets an authorized caller, typically a CI workflow, report a finished build and have a readable summary sent to the configured Telegram chat.

## ADDED Requirements

### Requirement: Accept a build report
The system SHALL accept POST `/notify` with a JSON body `{ status, repo, branch, commit, workflow, runUrl, message? }` and answer status 200 with `{ "success": true, "data": { "sent": true } }` after the message was sent.

#### Scenario: Successful build
- **WHEN** an authorized client sends POST `/notify` with status "success", repo "acme/app", branch "main", commit "0123456789abcdef", workflow "CI", runUrl "https://github.com/acme/app/actions/runs/1"
- **THEN** the response status is 200 and the body data is `{ "sent": true, "results": { ... } }` with one entry per platform
- **AND** exactly one message is sent

#### Scenario: Optional note
- **WHEN** the body also has `message` "Deployed to staging"
- **THEN** the sent message contains "Deployed to staging"

### Requirement: Validate the report
The system SHALL reject a body with status 422 `VALIDATION_ERROR` unless `status` is one of "success", "failure" or "cancelled", `repo`, `branch`, `commit` and `workflow` are non-empty strings, and `runUrl` is an https URL.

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

#### Scenario: Invalid optional field
- **WHEN** liveUrl is "http://example.com" or actor is empty
- **THEN** the response status is 422 and `error.details` has an entry for that field

#### Scenario: Too long
- **WHEN** `message` is 1001 characters long
- **THEN** the response status is 422 and `error.details` has an entry for `message`

### Requirement: Validate the optional fields and lengths
The system SHALL accept the optional fields `message`, `project`, `actor`, `liveUrl` and `failedStage`, SHALL reject any of them that is present but empty (except `message`) or, for `liveUrl`, not an https URL, and SHALL reject values above these limits with status 422: repo, branch, workflow, project and failedStage 200 characters, actor 100, commit 64, message 1000, runUrl and liveUrl 500.

#### Scenario: Limits are inclusive
- **WHEN** message is exactly 1000 characters long
- **THEN** the report is accepted

### Requirement: Message content
The system SHALL send an HTML message in the layout of the Lexigram990 build notifications: a bold headline, then one emoji-labelled line each for the project, the optional live URL, the job (failures only), the repository, branch, the first 7 characters of the commit, the workflow, the optional note and the optional actor, and last a link to the run.

#### Scenario: Success message
- **WHEN** a report with status "success", repo "acme/app", branch "main", commit "0123456789abcdef", workflow "CI", actor "dev" and the run URL "https://github.com/acme/app/actions/runs/1" is accepted
- **THEN** the sent message is these lines, in order: `✅ 🎉 <b>Build succeeded</b>`, `🧩 Project: app`, `📦 Repo: acme/app`, `🌿 Branch: main`, `🔖 Commit: 0123456`, `⚙️ Workflow: CI`, `👤 By: dev`, `🔗 <a href="https://github.com/acme/app/actions/runs/1">View run</a>`
- **AND** the message is sent as HTML

#### Scenario: Failure message
- **WHEN** a report with status "failure" and failedStage "Build and test" is accepted
- **THEN** the first line is `❌ 🚨 <b>Build failed</b>`
- **AND** a line `💥 Job: Build and test (failure)` follows the project line

#### Scenario: Failure without a stage
- **WHEN** a report with status "failure" and no failedStage is accepted
- **THEN** the job line is `💥 Job: Workflow (failure)`

#### Scenario: Cancelled reads as a failure
- **WHEN** a report with status "cancelled" is accepted
- **THEN** the first line is `❌ 🚨 <b>Build failed</b>`
- **AND** the job line is `💥 Job: Workflow (cancelled)`

#### Scenario: Live URL on success only
- **WHEN** a report has liveUrl "https://app.example.com" and status "success"
- **THEN** the message has the line `🚀 Live: https://app.example.com` after the project line
- **AND** the same report with status "failure" has no live line

#### Scenario: Project defaults to the repository name
- **WHEN** no project is given and repo is "acme/app"
- **THEN** the project line is `🧩 Project: app`

#### Scenario: Explicit project
- **WHEN** project is "Lexigram990 API"
- **THEN** the project line is `🧩 Project: Lexigram990 API`

#### Scenario: Optional lines are omitted
- **WHEN** no message, actor or liveUrl is given
- **THEN** the message has no note, "By" or live line

#### Scenario: Optional note
- **WHEN** message is "Deployed to staging"
- **THEN** the message has the line `📝 Note: Deployed to staging` after the workflow line

#### Scenario: Short commit
- **WHEN** the commit is "0123456789abcdef"
- **THEN** the sent text contains "0123456" and not "0123456789"

### Requirement: Message in each platform's markup
The system SHALL write the same layout in the markup of the platform it is sent to: Telegram HTML, Slack mrkdwn (`*bold*`, `<url|View run>`) and Discord Markdown (`**bold**`, `[View run](<url>)`), and SHALL keep each message within the platform's limit (Telegram 4096, Slack 3000, Discord 2000 characters) by shortening the note first and then the free-text fields, so the run link stays whole.

#### Scenario: Slack
- **WHEN** a success report is sent to Slack
- **THEN** the first line is `✅ 🎉 *Build succeeded*` and the last is `🔗 <https://github.com/acme/app/actions/runs/1|View run>`

#### Scenario: Discord
- **WHEN** a success report is sent to Discord
- **THEN** the first line is `✅ 🎉 **Build succeeded**` and the last is `🔗 [View run](<https://github.com/acme/app/actions/runs/1>)`

#### Scenario: Escaping expands the text
- **WHEN** every field is at its limit and made only of characters that the platform escapes
- **THEN** the message is within the platform's limit and still ends with the run link

### Requirement: Values cannot inject markup
The system SHALL escape every value it puts in the message for the platform it is sent to (Telegram: `&`, `<`, `>` and `"` in the link; Slack: `&`, `<`, `>`; Discord: the Markdown characters), so that no caller value can add markup, links or mentions.

#### Scenario: Markup in a value
- **WHEN** branch is `<script>alert(1)</script>` and message is `a & b <i>`
- **THEN** the message contains `&lt;script&gt;alert(1)&lt;/script&gt;` and `a &amp; b &lt;i&gt;`
- **AND** the only tags in the message are the headline's `<b>` and the link's `<a>`

#### Scenario: Mentions and links on Slack and Discord
- **WHEN** branch is `<!channel>` on Slack, or message is `[click](https://evil.dev)` on Discord
- **THEN** Slack shows `&lt;!channel&gt;` and Discord shows the text with its Markdown backslash-escaped

#### Scenario: Quote in the run link
- **WHEN** the run URL is `https://x.dev/a"b`
- **THEN** the link's href contains `a&quot;b` and the attribute is not closed early

### Requirement: The message always fits Telegram
The system SHALL keep the longest possible message within 4096 characters through the limits on each field.

#### Scenario: Every field at its limit
- **WHEN** every field is at its maximum length with a failure status
- **THEN** the message is at most 4096 characters long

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
