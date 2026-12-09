# Proposal

## Why

`NOTIFY_API_KEY` must be 32 or more random characters, and the docs told people to remember an `openssl` command. A project script makes a correct key one command, the same everywhere.

## What Changes

- Add `pnpm generate:key` (`scripts/generate-api-key.mjs`): prints 32 random bytes as base64url (43 characters, safe in a shell, `.env` and an HTTP header). It writes nothing.
- Point the README and `docs/deployment.md` at it.

## Impact

- New `scripts/generate-api-key.mjs`, a `package.json` script, `test/scripts/generate-api-key.spec.ts`, docs. No behaviour change in the API and no new dependency.
