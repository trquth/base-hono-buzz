# Proposal

## Why

The point of the notifier is that a repository gets a Telegram message when its build finishes. A reusable GitHub Actions workflow makes that a few lines in any repository, without each one rebuilding the request.

## What Changes

- Add `.github/workflows/notify.yml`, a reusable workflow (`workflow_call`) that posts the build result to Telegram through `POST /notify/telegram/build` (originally `POST /notify`, every configured platform).
- Document how another repository's workflow calls it, and the two repository secrets.

## Capabilities

### New Capabilities
- `github-action-notify`: the reusable workflow that reports a finished build to the notifier.

### Modified Capabilities

## Impact

- New `.github/workflows/notify.yml`; `docs/architecture.md`, `docs/deployment.md`, `README.md`.
- Needs the Worker deployed and `NOTIFY_URL` and `NOTIFY_API_KEY` set as repository (or organization) secrets. Not verifiable end to end without them.
