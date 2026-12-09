# Proposal

## Why

A deploy starts when a `vX.Y.Z` tag lands on main. Doing that by hand (edit the version, commit, tag, push) is easy to get wrong: a tag on a feature branch, a dirty tree, a tag that points at an unpushed commit, or a version that goes backwards. Lexigram990 solves this with `pnpm release`; this project gets the same command, without its database step.

## What Changes

- Add `pnpm release [x.y.z | patch | minor | major | current] [--dry-run] [--no-bump] [--skip-checks] [--yes]` (`scripts/release.sh`, with the shared step output in `scripts/lib/ui.sh`).
- It checks the repository, runs install, typecheck, test and build, asks for confirmation, commits `chore(release): vX.Y.Z`, tags and pushes main and the tag together.
- `--dry-run` shows what would happen and changes nothing.

## Capabilities

### New Capabilities
- `release-script`: cutting a release from a developer's machine.

### Modified Capabilities

## Impact

- New `scripts/release.sh`, `scripts/lib/ui.sh`, `test/scripts/release.spec.ts`, a `release` script in `package.json`; docs. No new dependency; no change to the API.
