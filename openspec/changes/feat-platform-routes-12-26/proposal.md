# Proposal

## Why

The fan-out routes send to every configured platform. Some callers want to reach one platform only.

## What Changes

- Add `POST /notify/<platform>/build` and `POST /notify/<platform>/custom` for telegram, slack and discord. Each sends to that platform only.
- The single `NOTIFY_API_KEY` covers every notify endpoint, including these; there are no per-platform keys.
- Keep `POST /notify` and `POST /notify/custom` unchanged, and the GitHub workflow with them.

## Capabilities

### New Capabilities
- `notify-platform-routes`: the six per-platform endpoints.

### Modified Capabilities

## Impact

- New `src/routes/platform.route.ts`; `selectPlatform` in `src/services/notify-targets.ts`; `src/app.ts`, OpenAPI, tests, docs, README.
- No new secrets and no new dependencies.
