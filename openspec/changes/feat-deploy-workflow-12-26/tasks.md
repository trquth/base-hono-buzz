# Tasks

## 1. Workflow

- [x] 1.1 Add `.github/workflows/deploy.yml` (verify, deploy, notify jobs), `.nvmrc`, and pin pnpm with `packageManager` in `package.json`; verify `test/workflow/deploy.spec.ts` covers every scenario (tag pattern, main-only manual runs, main-ancestor check, job order and artifact hand-off, `production` environment, secrets check, credentials only in two steps, no Worker secrets, concurrency, notify status).

## 2. Docs and gates

- [x] 2.1 Document the setup in `docs/deployment.md`, `README.md` and `docs/architecture.md` (secrets, token permission, setting the Worker secrets once, releasing with `pnpm release` or a tag); verify the names match the workflow.
- [x] 2.2 Run `openspec validate --all --strict`, `pnpm typecheck`, `pnpm build` and `pnpm test`; verify all pass.
