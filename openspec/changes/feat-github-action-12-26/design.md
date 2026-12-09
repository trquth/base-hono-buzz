# Design

## Context

`POST /notify` (see `feat-notify-route-12-26`) takes `{ status, repo, branch, commit, workflow, runUrl, message? }` with a bearer key. GitHub provides `github.repository`, `github.ref_name`, `github.sha`, `github.workflow`, `github.server_url` and `github.run_id`.

## Goals / Non-Goals

**Goals:**
- A copy-paste-sized caller; no third-party action to trust with the key.

**Non-Goals:**
- Auto-detecting job status (a reusable workflow cannot see the caller's other jobs without `needs`), a composite action, retries.

## Decisions

- **Reusable workflow** (`on: workflow_call`) with input `status` (required), optional `message`, and secrets `NOTIFY_URL`, `NOTIFY_API_KEY`. The caller passes `status: ${{ needs.build.result }}` with `needs: build` and `if: always()`; `needs.<job>.result` already yields success, failure, cancelled or skipped, and "skipped" is mapped to "cancelled".
- **Payload**: built with `jq -n --arg ...` from `env` values, never string-interpolated into the shell, so quotes and newlines are safe and there is no script injection from branch names or the message.
- **Request**: `curl --silent --show-error --write-out` with `--max-time 20`; the key is sent by `-H "Authorization: Bearer ${NOTIFY_API_KEY}"` read from the environment, with `set +x`, and the URL comes from the `NOTIFY_URL` secret (GitHub masks secrets in logs).
- **Script lives in the workflow**: a reusable workflow called from another repository cannot check out this repository's files without knowing its owner, so the shell step is inline in `notify.yml` (reading only `env`). Tests parse the YAML (`yaml` dev dependency), extract that `run:` step and execute it with `bash` against a local stub server.
- **Never fails the build**: the step ends with `exit 0` after logging the HTTP status and body, plus `continue-on-error: true` on the job.
- **Permissions**: `permissions: {}`; the workflow needs no token scopes.

## Risks / Trade-offs

- [Cannot be run end to end here] → The YAML is linted and the payload step is dry-run locally with sample values; a real run needs a deployed Worker and secrets.
- [`workflow_call` secrets must be passed explicitly] → Documented in the README example (or `secrets: inherit`).
