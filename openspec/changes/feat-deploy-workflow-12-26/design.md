# Design

## Context

The Worker is built and deployed with the `cf` CLI. Cloudflare's CI guide authenticates `cf` with `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`, and recommends building once and deploying that build with `--prebuilt`. The repository secrets are named `BUZZ_CLOUDFLARE_API_TOKEN` and `BUZZ_CLOUDFLARE_ACCOUNT_ID` (prefixed so they are not confused with other projects' credentials) and mapped to those environment variables. Lexigram990's workflows (the API's tag-triggered deploy, and the React app's verify/deploy jobs with a `production` environment and a secrets check) are the model.

## Goals / Non-Goals

**Goals:** a safe, repeatable release from a tag. **Non-Goals:** syncing the Worker's secrets, preview or staging environments, rollbacks, changing `notify.yml`.

## Decisions

- **Tag release** (`vX.Y.Z` on main) like Lexigram990, so a deploy is a deliberate act. Manual runs are allowed on main for re-deploys.
- **`cf`, not Wrangler or a third-party action**: the project rules, and the workflow only uses `actions/*`, so nothing outside GitHub sees the token.
- **Two jobs, build once**: `verify` runs the checks and builds; `deploy` downloads that build (artifact `cloudflare-output`, the hidden `.cloudflare/output` folder, so `include-hidden-files`) and ships it with `--prebuilt` after a dry run, so what was tested is what ships and a failed deploy can be re-run without rebuilding.
- **`production` environment** shows each run under Deployments and links the live URL (`vars.WORKER_URL`); protection rules (required reviewers) can be added later in GitHub without changing the workflow.
- **Secrets check step**: fails with an `::error` naming the missing secret(s) and where to add them, instead of a cryptic `cf` authentication error.
- **Credentials only in the secrets check and the deploy step's `env`**, never inline, so an earlier step or a script cannot print them.
- **Worker secrets by hand**: the cf CLI sets them once (`cf workers secrets update`); a deploy never changes them, so no chat token or webhook URL is stored in GitHub.
- **`packageManager` in `package.json`** pins pnpm; `pnpm/action-setup` reads it (as Lexigram990 does). It is the one action not owned by GitHub, so it is pinned to a major version and never given a secret. Node comes from `.nvmrc`, which `pnpm release` and CI share.
- **Notify via the reusable workflow**: it already skips quietly when its secrets are missing and always exits 0.

## Risks / Trade-offs

- [The dry run might need credentials] → they are available in that job; if the dry run rejects a downloaded build, deploy rebuilds instead of downloading.
- [The build output may not be portable between jobs] → it holds no absolute paths in this project's build; if a real run shows otherwise, drop the artifact and build in `deploy`.
- [`pnpm/action-setup` with a very new pnpm] → untested here; if it cannot install the pinned version, fall back to `npm install -g pnpm@<version>`.
- [A leaked API token can deploy] → scope it to "Edit Cloudflare Workers" on this account only and rotate it.
- [Wrong Worker secrets on first deploy] → documented order: set secrets, then tag.
