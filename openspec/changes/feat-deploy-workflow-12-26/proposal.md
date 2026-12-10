# Proposal

## Why

The Worker is deployed by hand. A release should be one action that first proves the code builds and passes its tests, then deploys the exact build, and creates the Worker with its secrets on the first run, so nothing is deployed by hand. Lexigram990 already does this with a verify job, a deploy job in a `production` environment, a clear message when secrets are missing, and a one-command release script; this project follows it.

## What Changes

- Add `.github/workflows/deploy.yml` with three jobs. `verify`: on a version tag `vX.Y.Z` (or a manual run on main) it checks the tag is on main, installs with the frozen lockfile, type checks, tests, builds and uploads the build. `deploy` (needs `verify`, environment `production` linked to the `WORKER_URL` variable): downloads that build, checks the deploy secrets are set (with a clear error naming the missing ones), dry-runs and deploys it with `cf deploy --prebuilt --secrets-file .github/worker-secrets.env`. `notify`: reports the result through the existing `notify.yml`.
- pnpm comes from `packageManager` through `pnpm/action-setup`, and Node from `.nvmrc` through `actions/setup-node`.
- Cloudflare credentials come from the repository secrets `BUZZ_CLOUDFLARE_API_TOKEN` and `BUZZ_CLOUDFLARE_ACCOUNT_ID` (as the environment variables `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` that `cf` reads), given to the secrets check and the deploy step only.
- The Worker's own secrets are repository secrets `BUZZ_<NAME>` and are uploaded with every deploy; `.github/worker-secrets.env` names the keys and holds no value.
- Pin pnpm with `packageManager` in `package.json`; add `.nvmrc`.

## Capabilities

### New Capabilities
- `deploy-workflow`: releasing the Worker to Cloudflare from GitHub Actions.

### Modified Capabilities

## Impact

- New `.github/workflows/deploy.yml`, `.nvmrc`, `test/workflow/deploy.spec.ts`; `package.json` (`packageManager`); `docs/deployment.md`, `README.md`, `docs/architecture.md`.
- Two new repository secrets and one `production` environment (created by GitHub on first run); no new dependencies and no Worker change. `pnpm/action-setup` is the only non-GitHub-owned action and receives no secret.
