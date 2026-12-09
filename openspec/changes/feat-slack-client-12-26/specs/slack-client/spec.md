# Spec Delta

## Purpose

Posts a message to a Slack incoming webhook, escaping caller text and reporting failures without exposing the webhook URL.

## ADDED Requirements

### Requirement: Post to the webhook
The system SHALL send a POST with a JSON body `{ "text": ... }` to the configured webhook URL.

#### Scenario: Plain text
- **WHEN** the plain message `a <b> & c` is sent
- **THEN** the request body is `{ "text": "a &lt;b&gt; &amp; c" }`

### Requirement: Plain text cannot create links or mentions
The system SHALL escape `&`, `<` and `>` in plain text, so `<!channel>` and `<https://x|y>` are shown literally.

#### Scenario: Mention in plain text
- **WHEN** the plain message `<!channel> hi` is sent
- **THEN** the request text is `&lt;!channel&gt; hi`

### Requirement: Markup from the service is sent as is
The system SHALL send text marked as markup unchanged and without shortening it, and SHALL shorten plain text to 3000 characters ending with "…".

#### Scenario: Markup
- **WHEN** the text `*bold* <https://x.dev|link>` is sent as markup
- **THEN** the request text is exactly that string

#### Scenario: Long plain text
- **WHEN** plain text of 3050 characters is sent
- **THEN** the request text is 3000 characters long and ends with "…"

### Requirement: Failures never expose the webhook URL
The system SHALL map a non-2xx answer, a network failure and a timeout to status 502 with code `SLACK_ERROR` and the fixed message "Could not send the Slack message.", with no URL or cause.

#### Scenario: Slack rejects the payload
- **WHEN** the webhook answers 400 `invalid_payload`
- **THEN** a 502 `SLACK_ERROR` is thrown

#### Scenario: Network failure
- **WHEN** fetch throws an error whose message contains the webhook URL
- **THEN** a 502 `SLACK_ERROR` is thrown and nothing in it contains the URL

### Requirement: Only Slack's own webhook host
The system SHALL accept as a webhook only an https URL on `hooks.slack.com` whose path starts with `/services/`.

#### Scenario: Other host
- **WHEN** the URL is `https://hooks.slack.com.evil.example/services/a` or uses http
- **THEN** it is not a Slack webhook URL
