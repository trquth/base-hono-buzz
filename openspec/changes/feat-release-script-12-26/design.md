# Design

## Context

Lexigram990's `scripts/release.sh` is the model. Here the deploy target is Cloudflare through `deploy.yml`, and there is no database, so its migration step and Render text are dropped.

## Goals / Non-Goals

**Goals:** one safe command from a clean main to a pushed tag. **Non-Goals:** publishing to npm, changelogs, signing tags, pushing from CI.

## Decisions

- **Everything is checked before anything changes**: branch, clean tree, fetch, in sync with origin, tag unused locally and remotely, version above the last tag and not below `package.json`. Then the checks run. Only then is the user asked.
- **An edited `"version"` in `package.json` is allowed** and goes into the release commit, so a hand-set version works with `pnpm release current`.
- **No argument**: `current` when `package.json` is ahead of the last tag, otherwise `patch`. `patch|minor|major` count from the higher of the two.
- **Atomic push** (`git push --atomic origin main vX.Y.Z`): the tag never points at a commit the remote lacks. If it fails the local tag and release commit are undone (a hand-edited version stays in the working tree), and the script confirms the tag really is on the remote afterwards.
- **Lightweight tag**, because the workflow needs the plain commit SHA.
- **Confirmation needs a terminal** unless `--yes`, so a pipe or CI cannot release by accident. `--dry-run` needs neither.
- **`RELEASE_REMOTE`** selects the remote so tests use a throwaway bare repository, never the real origin.
- **Same step output as Lexigram990** (`scripts/lib/ui.sh`, copied unchanged) for a familiar look.

## Risks / Trade-offs

- [A push from the developer's machine needs their SSH key] → the error message says how to check it.
- [The script is bash] → it targets macOS bash 3.2 and Linux; no Windows support.
- [The confirmation prompt is not covered by tests] → it needs a terminal; tests cover the refusal without one and every other path.
