# Proposal

## Why

The everyday commands (run, check, release) are spread over several `pnpm` scripts, and the port the dev server uses varies. Lexigram990 has a `pnpm manage` menu that puts them in one place; this project gets the same, so the deploy flow (`check`, `release-dry`, `release`) is one numbered menu away.

## What Changes

- Add `pnpm manage` (`scripts/manage.sh`): an interactive numbered menu, or `pnpm manage <action>` for one action. Actions: `dev`, `docs`, `health`, `env`, `key`, `check`, `typecheck`, `test`, `build`, `install`, `release-dry`, `release`.
- It only calls existing scripts (`pnpm …`, `scripts/release.sh`), so their own checks and confirmations apply. `env` shows which variables are set and never prints a value.

## Impact

- New `scripts/manage.sh`, `test/scripts/manage.spec.ts`, a `manage` script in `package.json`, docs. No new dependency and no change to the API.
