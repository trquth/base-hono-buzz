# Tasks

## 1. Workflow

- [x] 1.1 Create `.github/workflows/notify.yml` per the design; verify it parses as YAML (and passes `actionlint` if installed).
- [x] 1.2 Write the payload and request step inline in the workflow (reads only `env`), and verify `test/workflow/notify.spec.ts` extracts it from the YAML and runs it with `bash` against a local stub server for success, a non-2xx response and an unreachable URL (exit code 0, status logged), and checks the JSON for a branch containing quotes and a newline.
- [x] 1.3 Verify the key never appears in the script's stdout/stderr in any of those runs, and that the workflow YAML has `workflow_call` inputs and secrets as specified, `permissions: {}` and `continue-on-error: true`.

## 2. Docs

- [x] 2.1 Document the caller snippet and the `NOTIFY_URL` / `NOTIFY_API_KEY` secrets in `README.md`, `docs/deployment.md` and `docs/architecture.md`; verify the snippet's input names match the workflow.
- [x] 2.2 Run `openspec validate --all --strict`, `pnpm typecheck`, `pnpm build` and `pnpm test`; verify all pass.

## 3. Optional project details

- [x] 3.1 Add the optional inputs `project`, `failed_stage` and `live_url` and the `ACTOR` env to `.github/workflows/notify.yml`, adding the fields to the `jq` payload only when non-empty; verify `test/workflow/notify.spec.ts` covers the "Optional project details" scenarios, including special characters in the values.
- [x] 3.2 Update the caller snippet in `README.md`, `docs/architecture.md` and `docs/deployment.md`; verify the input names match the workflow.

## 4. Platforms

- [x] 4.1 Add the optional `platforms` input to `.github/workflows/notify.yml` (comma-separated, trimmed, added as an array only when non-empty); verify `test/workflow/notify.spec.ts` covers the "Optional platforms" scenarios.
- [x] 4.2 Send to Telegram only: post to `<NOTIFY_URL>/notify/telegram/build` and remove the `platforms` input; `test/workflow/notify.spec.ts` covers "Telegram only". Docs: `README.md`, `docs/architecture.md`, `docs/deployment.md`.
