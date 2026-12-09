# Proposal

## Why

`POST /notify` can post to a private Telegram chat, so only the GitHub Action (and the owner) may call it. A shared bearer key is the simplest control that fits a Worker called from CI.

## What Changes

- Add a bearer-key middleware that protects every route except `GET /` and `GET /health`.
- Add the `NOTIFY_API_KEY` secret and the `UNAUTHORIZED` error code.

## Capabilities

### New Capabilities
- `api-auth`: authenticating callers with the shared bearer key.

### Modified Capabilities

## Impact

- `src/middleware/auth.middleware.ts`, `src/lib/error-code.ts`, `src/app.ts`, `cloudflare.config.ts`, `.env.example`, tests, `docs/` and `README.md`.
