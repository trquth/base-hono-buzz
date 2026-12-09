# Tasks

## 1. Rename

- [x] 1.1 Change the name in `package.json` and `cloudflare.config.ts` to `base-hono-buzz`, and the caller snippets in `README.md`, `docs/architecture.md` and `.github/workflows/notify.yml`; verify `grep -rIn "base-hono-telegram-notifier"` (excluding `node_modules`, `.git`, `.cloudflare`, `dist`) finds nothing.
- [x] 1.2 Run `openspec validate --all --strict`, `pnpm typecheck`, `pnpm build` and `pnpm test`; verify all pass.
