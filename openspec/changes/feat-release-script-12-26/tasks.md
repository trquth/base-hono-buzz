# Tasks

## 1. Script

- [x] 1.1 Add `scripts/release.sh`, `scripts/lib/ui.sh` and the `release` script in `package.json`; verify `test/scripts/release.spec.ts` covers each requirement (version rules, checks before changes, dry run, refusals, atomic push and rollback, failing checks).

## 2. Docs and gates

- [x] 2.1 Document `pnpm release` in `README.md` and `docs/deployment.md`; verify the options match `--help`.
- [x] 2.2 Run `openspec validate --all --strict`, `pnpm typecheck`, `pnpm build` and `pnpm test`; verify all pass.
