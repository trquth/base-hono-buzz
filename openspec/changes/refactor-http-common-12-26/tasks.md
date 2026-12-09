# Tasks

## 1. Move the shared code

- [x] 1.1 Create `src/common/http/{envelope,error-code,validation,error-handler,configure-app}.ts` and `src/common/version.ts` from the `src/lib` files and the handlers in `src/app.ts`; verify `pnpm typecheck` passes.
- [x] 1.2 Move `src/middleware/auth.middleware.ts` to `src/common/auth/auth.middleware.ts` and `src/testing/fakes.ts` to `src/common/testing/fakes.ts`; update every import in `src/` and `test/`; verify `pnpm typecheck && pnpm build && pnpm test` pass with only import paths changed in tests.
- [x] 1.3 Delete the old files and folders and verify `grep -rn "lib/\(http\|error-code\|validation\|version\)\|/middleware/\|/testing/fakes" src test` finds only `common/` paths.

## 2. Docs

- [x] 2.1 Update `docs/architecture.md` (folder table), `docs/coding-standards.md`, `docs/ai-instructions.md` and `CLAUDE.md`; verify `grep` finds no stale paths in docs.
- [x] 2.2 Run `openspec validate --all --strict`, `pnpm typecheck`, `pnpm build` and `pnpm test`; verify all pass.
