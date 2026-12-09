# Proposal

## Why

The code every endpoint shares (envelope, error codes, validation, version, auth, test fakes) is spread over `src/lib/`, `src/middleware/` and `src/testing/`. The Passmoji API keeps all of it in `src/common/` (`http/`, `auth/`, `testing/`, `version.ts`). Following that layout makes the shared HTTP code easy to find and reuse.

## What Changes

- Move `src/lib/{http,error-code,validation,version}.ts` to `src/common/http/{envelope,error-code,validation}.ts` and `src/common/version.ts`.
- Move the error handling out of `src/app.ts` into `src/common/http/error-handler.ts` and `src/common/http/configure-app.ts`.
- Move `src/middleware/auth.middleware.ts` to `src/common/auth/` and `src/testing/fakes.ts` to `src/common/testing/`.
- `src/lib/telegram.ts` stays. No behavior change.

## Capabilities

### New Capabilities

### Modified Capabilities

## Impact

- Every import of the moved files in `src/` and `test/`; `docs/architecture.md`, `docs/coding-standards.md`, `docs/ai-instructions.md`, `CLAUDE.md`.
- `skip_specs: true`: no spec-level behavior changes. The envelope additions follow in `feat-http-contract-12-26`.
