# Proposal

## Why

The Worker has no icon: browser tabs (including the Swagger UI at `/docs`) show a blank favicon, and the README has no logo. The project now has an app icon (`base-hono-buzz.svg`: a navy tile with an orange bell, an amber flame and buzz lines).

## What Changes

- Commit the icon as `assets/icon.svg`, stripped of its embedded C2PA metadata (about 8 KB) and its fixed 1024px size, keeping the `viewBox` and `<title>`.
- Serve it publicly at GET `/favicon.svg` and GET `/favicon.ico` as `image/svg+xml`, cached for a day. The Swagger UI page at `/docs` keeps Swagger's default icon, linked in its `<head>` from the CDN that serves its CSS and JS, so the tab does not fall back to the app's `/favicon.ico`.
- The two routes are images, not JSON: they use no envelope and are left out of the OpenAPI document.
- Show the icon at the top of `README.md`.

## Capabilities

### New Capabilities
- `app-icon`: the app icon and the public favicon routes.

### Modified Capabilities

## Impact

- New `assets/icon.svg`, `src/types/raw.d.ts` (types for Vite `?raw` imports), `src/routes/favicon.route.ts`, `src/app.ts`, `src/common/http/docs.ts`, `test/routes/favicon.spec.ts`.
- `docs/architecture.md`, `docs/coding-standards.md`, `README.md`.
- No new bindings, secrets or dependencies.
