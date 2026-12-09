# Design

## Context

The fan-out routes call `selectTargets` and `deliver`. A platform endpoint is the same flow with the target fixed by the path. See proposal.md.

## Goals / Non-Goals

**Goals:** per-platform endpoints with no duplicated rendering or delivery code.

**Non-Goals:** per-platform or finer-grained keys, removing the fan-out routes, changing the workflow.

## Decisions

- **`createPlatformRoutes(platform)`** builds both routes for one platform; `src/app.ts` mounts it at `/notify/<platform>`. Request schemas derive from the fan-out schemas with `omit`, so a field is defined once. The custom schema keeps `format` only for Telegram.
- **`selectPlatform`** returns the platform's repository or throws 503 `NOT_CONFIGURED`; `deliver([target], ...)` rethrows the platform's own error, as for a single target.
- **Auth** is the existing `authMiddleware` with the one `NOTIFY_API_KEY`, applied by `app.use('/notify/*', ...)`, so the platform endpoints are protected like the rest.
- **Explicit paths**: only `/notify/*` is protected, so health stays public and unknown paths still answer 404 after authentication.

## Risks / Trade-offs

- [One key reaches every platform] → accepted: one secret to manage; rotate it to revoke access.
