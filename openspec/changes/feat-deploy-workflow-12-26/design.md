# Design

## Context

The Worker is built and deployed with the `cf` CLI. Cloudflare's CI guide authenticates `cf` with `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`, and recommends building once and deploying that build with `--prebuilt`. The repository secrets are named `BUZZ_CLOUDFLARE_API_TOKEN` and `BUZZ_CLOUDFLARE_ACCOUNT_ID` (prefixed so they are not confused with other projects' credentials) and mapped to those environment variables. Lexigram990's workflows (the API's tag-triggered deploy, and the React app's verify/deploy jobs with a `production` environment and a secrets check) are the model.

## Goals / Non-Goals

**Goals:** a safe, repeatable release from a tag. **Non-Goals:** preview or staging environments, rollbacks, changing `notify.yml`.

## Decisions

- **Tag release** (`vX.Y.Z` on main) like Lexigram990, so a deploy is a deliberate act. Manual runs are allowed on main for re-deploys.
- **`cf`, not Wrangler or a third-party action**: the project rules, and the workflow only uses `actions/*`, so nothing outside GitHub sees the token.
- **Two jobs, build once**: `verify` runs the checks and builds; `deploy` downloads that build (artifact `cloudflare-output`, the hidden `.cloudflare/output` folder, so `include-hidden-files`) and ships it with `--prebuilt` after a dry run, so what was tested is what ships and a failed deploy can be re-run without rebuilding.
- **`production` environment** shows each run under Deployments and links the live URL (`https://buzz.tranquthien.workers.dev`, written in the workflow); protection rules (required reviewers) can be added later in GitHub without changing the workflow.
- **Secrets check step**: fails with an `::error` naming the missing secret(s) and where to add them, instead of a cryptic `cf` authentication error.
- **Credentials and Worker secrets only in the secrets check and the deploy step's `env`**, never inline, so an earlier step or a script cannot print them.
- **Worker secrets from GitHub, on every deploy**: `cf` cannot set secrets on a Worker that does not exist yet, and every deploy should come from Actions, so `cf deploy --prebuilt --secrets-file .github/worker-secrets.env` uploads them with each version. The file names the keys only; `cf` uploads only declared keys and takes the values from the step's environment (`<NAME>: ${{ secrets.BUZZ_<NAME> }}`), so no value is written to disk. GitHub is the one place to set them.
- **`packageManager` in `package.json`** pins pnpm; `pnpm/action-setup` reads it (as Lexigram990 does). It is the one action not owned by GitHub, so it is pinned to a major version and never given a secret. Node comes from `.nvmrc`, which `pnpm release` and CI share.
- **Notify via the reusable workflow**: it always exits 0. It is called with the deployed Worker's URL and `BUZZ_NOTIFY_API_KEY`, the key the Worker was deployed with, so no separate `NOTIFY_URL`/`NOTIFY_API_KEY` secret is kept in sync.

## Risks / Trade-offs

- [The dry run might need credentials] → they are available in that job; if the dry run rejects a downloaded build, deploy rebuilds instead of downloading.
- [The build output may not be portable between jobs] → it holds no absolute paths in this project's build; if a real run shows otherwise, drop the artifact and build in `deploy`.
- [`pnpm/action-setup` with a very new pnpm] → untested here; if it cannot install the pinned version, fall back to `npm install -g pnpm@<version>`.
- [A leaked API token can deploy] → scope it to "Edit Cloudflare Workers" on this account only and rotate it.
- [A value set by hand on the Worker is overwritten at the next deploy] → documented: change the GitHub secret instead.
- [The chat token and webhook URLs now live in GitHub] → repository secrets, given only to two steps of the deploy job and to no action; anyone who can edit workflows on main could read them, as with the Cloudflare token.
