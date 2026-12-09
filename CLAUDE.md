# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

# Build Notifier

A Hono app on Cloudflare Workers that sends build notifications to Telegram, Slack and Discord, so a GitHub Action can notify chats when a build completes. The repo is still mostly the Hono starter (`src/index.ts` serves `GET /`); the docs describe the planned shape.

@docs/README.md
@docs/architecture.md
@docs/coding-standards.md
@docs/ai-instructions.md
@docs/deployment.md
@docs/openspec.md
@AGENTS.md

## Commands

This project uses **pnpm**; `AGENTS.md` writes commands for npm, so translate them.

- `pnpm install`
- `pnpm typecheck`: `cf workers types && tsc`; also regenerates `.cloudflare/types` (`Env`), so run it after editing `cloudflare.config.ts`
- `pnpm build`: `cf build`
- `pnpm run deploy`: `cf deploy` (plain `pnpm deploy` is a different built-in pnpm command)
- `pnpm start:dev`: `cf dev`, humans only
- `pnpm test`: Vitest (`vitest run`); a single file: `pnpm test test/lib/telegram.spec.ts`; a single test: add `-t "<name>"`
- `pnpm generate:key`: print a new random `NOTIFY_API_KEY` (writes nothing)
- `pnpm release [patch|minor|major|x.y.z] [--dry-run]`: bumps, commits, tags and pushes main and the tag, which deploys (`scripts/release.sh`). Never run it without `--dry-run` unless the user asked: it pushes to origin
- `pnpm manage [action]`: interactive menu over the commands above (`scripts/manage.sh`)
- No linter is configured yet.

## Rules

1. **Read the rule files above that touch your task before you start.**
2. **Keep them true.** If a task changes the architecture, coding rules, bindings or deployment, update the matching file in `docs/` as part of the task.
3. **Keep `README.md` current** whenever setup, commands, env vars or routes change.
