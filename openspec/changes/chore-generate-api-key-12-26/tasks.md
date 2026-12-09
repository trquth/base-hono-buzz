# Tasks

## 1. Script

- [x] 1.1 Add `scripts/generate-api-key.mjs` and the `generate:key` script; verify `test/scripts/generate-api-key.spec.ts` checks the output is one 43-character base64url line of 32 random bytes and differs on every run.
- [x] 1.2 Update `README.md` and `docs/deployment.md`; verify they name `pnpm generate:key`.
- [x] 1.3 Run `openspec validate --all --strict`, `pnpm typecheck`, `pnpm build` and `pnpm test`; verify all pass.
