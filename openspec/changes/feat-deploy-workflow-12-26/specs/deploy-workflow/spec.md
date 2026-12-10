# Spec Delta

## Purpose

Releases the Worker to Cloudflare from GitHub Actions only after it passes its checks, without managing the Worker's own secrets.

## ADDED Requirements

### Requirement: Deploy on a version tag or by hand
The system SHALL run the deploy workflow only when a tag matching `v<number>.<number>.<number>` is pushed or when it is started manually, and SHALL deploy a manual run only from the main branch.

#### Scenario: Version tag
- **WHEN** the tag `v1.2.3` is pushed
- **THEN** the deploy workflow runs

#### Scenario: Other tags
- **WHEN** the tag `vtest`, `v1.2` or `v1.2.3-rc` is pushed
- **THEN** the deploy workflow does not run

#### Scenario: Manual run off main
- **WHEN** the workflow is started manually on a branch other than main
- **THEN** the deploy job is skipped

### Requirement: Only commits on main are deployed
The system SHALL fail a tag run before installing anything when the tagged commit is not an ancestor of `origin/main`.

#### Scenario: Tag on a feature branch
- **WHEN** a version tag points at a commit that is not on main
- **THEN** the run fails with an error naming the tag
- **AND** nothing is deployed

### Requirement: Checks gate the deploy
The system SHALL run a verify job that installs with a frozen lockfile, type checks, tests and builds in that order, and SHALL start the deploy job only after the verify job succeeded. The deploy job SHALL dry-run and then deploy the build produced by the verify job with `cf deploy --prebuilt`.

#### Scenario: A test fails
- **WHEN** `pnpm test` fails in the verify job
- **THEN** the build step and the deploy job do not run

#### Scenario: All checks pass
- **WHEN** the verify job succeeds
- **THEN** the deploy job deploys the build that the verify job produced

### Requirement: Missing Cloudflare secrets are reported clearly
The system SHALL fail the deploy job before deploying, with an error naming each missing secret, when any deploy secret is not set: `BUZZ_CLOUDFLARE_API_TOKEN`, `BUZZ_CLOUDFLARE_ACCOUNT_ID`, or `BUZZ_<NAME>` for any of the Worker's secrets.

#### Scenario: A secret is missing
- **WHEN** `BUZZ_CLOUDFLARE_ACCOUNT_ID` is not set in the repository
- **THEN** the deploy job fails with an error that names `BUZZ_CLOUDFLARE_ACCOUNT_ID`
- **AND** nothing is deployed

#### Scenario: A Worker secret is missing
- **WHEN** `BUZZ_TELEGRAM_BOT_TOKEN` is not set in the repository
- **THEN** the deploy job fails with an error that names `BUZZ_TELEGRAM_BOT_TOKEN`
- **AND** nothing is deployed

### Requirement: Deploys are recorded in the production environment
The system SHALL run the deploy job in the GitHub environment `production`, linked to the Worker's URL `https://buzz.tranquthien.workers.dev`.

#### Scenario: A deploy runs
- **WHEN** the deploy job runs
- **THEN** the run appears under the repository's deployments for `production`

### Requirement: Credentials stay in two steps
The system SHALL read the repository secrets `BUZZ_CLOUDFLARE_API_TOKEN` and `BUZZ_CLOUDFLARE_ACCOUNT_ID` into the environment variables `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`, and each `BUZZ_<NAME>` Worker secret into `<NAME>`, in the environment of the secrets check and the deploy step only, SHALL NOT write a secret into a command line, SHALL give no secret to any third-party action, and SHALL grant the workflow read-only repository permissions.

#### Scenario: Other steps
- **WHEN** the install, check, build or any action step runs
- **THEN** it has no Cloudflare credential or Worker secret in its environment

### Requirement: The Worker's secrets are uploaded from GitHub on every deploy
The system SHALL upload the Worker's secrets (every `bindings.secret()` in `cloudflare.config.ts`) with each deployed version, taking each value from the repository secret `BUZZ_<NAME>`, from a committed file `.github/worker-secrets.env` that names the keys and holds no value, and SHALL NOT print a secret or write one to a file.

#### Scenario: First deploy
- **WHEN** the Worker does not exist yet and every deploy secret is set
- **THEN** the deploy creates the Worker with its secrets

#### Scenario: Deploy
- **WHEN** the workflow deploys an existing Worker
- **THEN** the Worker's secrets equal the `BUZZ_*` repository secrets

### Requirement: One deploy at a time
The system SHALL queue deploys in one concurrency group and SHALL NOT cancel a deploy that is running.

#### Scenario: Two tags in a row
- **WHEN** a second version tag is pushed during a deploy
- **THEN** it waits for the first to finish

### Requirement: Report the result without failing the deploy
The system SHALL report the deploy result to Telegram through `notify.yml` after the deploy, whatever its result, posting to `https://buzz.tranquthien.workers.dev/notify/telegram/build` with the key `BUZZ_NOTIFY_API_KEY`, and SHALL NOT fail the run when the notification fails or its secrets are not set.

#### Scenario: Failed deploy
- **WHEN** the deploy job fails
- **THEN** the notify job still runs with status failure and the failed stage "Deploy to Cloudflare"

#### Scenario: Failed checks
- **WHEN** the verify job fails
- **THEN** the deploy job is skipped
- **AND** the notify job runs with status failure and the failed stage "Typecheck, test and build"
