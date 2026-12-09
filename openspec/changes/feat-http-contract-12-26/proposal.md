# Proposal

## Why

Every route and every caller (the GitHub Action, scripts) needs one predictable response shape and one place that turns errors into responses, so clients branch on a stable `code` and nothing leaks.

## What Changes

- Add the success and failure envelopes, `app.onError`, a JSON 404, and a validation hook that answers 422.
- Add `GET /health`.
- Add `VALIDATION_ERROR` and `NOT_FOUND` error codes.

## Capabilities

### New Capabilities
- `http-contract`: response envelopes, error handling, validation failures, 404 and the public health endpoint.

### Modified Capabilities

## Impact

- `src/app.ts`, `src/lib/error-code.ts`, new `src/lib/http.ts`, `src/routes/health.route.ts`, tests, `docs/architecture.md`, `README.md`.
