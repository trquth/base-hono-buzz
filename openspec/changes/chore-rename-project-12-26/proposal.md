# Proposal

## Why

The project is being renamed from `base-hono-telegram-notifier` to `base-hono-buzz`. The package name, the Worker name and the workflow caller snippets must agree with it.

## What Changes

- Rename the package in `package.json` and the Worker in `cloudflare.config.ts`.
- Update the `uses: <owner>/...` snippets in `README.md`, `docs/architecture.md` and `.github/workflows/notify.yml`.
- The product title "Telegram Notifier" (OpenAPI title, docs realm, CLAUDE.md heading) and the folder name are unchanged.

## Capabilities

### New Capabilities

### Modified Capabilities

## Impact

- Identifier only; no behavior change. The Worker is not deployed yet, so nothing is orphaned.
- `skip_specs: true`.
