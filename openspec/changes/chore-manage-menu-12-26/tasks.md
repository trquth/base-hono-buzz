# Tasks

## 1. Menu

- [x] 1.1 Add `scripts/manage.sh` and the `manage` script in `package.json`; verify `test/scripts/manage.spec.ts` covers help, an unknown action, `env` (set and missing, never a value), and running an action from the menu by number and by name.
- [x] 1.2 Document `pnpm manage` in `README.md`; verify the action list matches `pnpm manage help`.
- [x] 1.3 Run `openspec validate --all --strict`, `pnpm typecheck`, `pnpm build` and `pnpm test`; verify all pass.
