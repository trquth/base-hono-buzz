# Proposal

## Why

Callers of the notifier (the GitHub Action, people writing scripts) need an accurate, browsable description of the API. Generating it from the same Zod schemas that validate requests keeps the docs from drifting, and gating it like the Passmoji API keeps it off in production by default.

## What Changes

- Describe `GET /`, `GET /health` and `POST /notify` as OpenAPI routes (request body, success envelope, error envelope, Bearer security) built from the existing Zod schemas.
- Serve the OpenAPI 3.1 document at `/docs-json` and Swagger UI at `/docs`, only when `SWAGGER_ENABLED` is `true`, and then behind Basic auth (`SWAGGER_USER`, `SWAGGER_PASSWORD`).
- Declare the new bindings. Routes validate through the OpenAPI layer with the same 422 `VALIDATION_ERROR` behavior.

## Capabilities

### New Capabilities
- `api-docs`: the generated OpenAPI document and Swagger UI, and who may reach them.

### Modified Capabilities

## Impact

- New dependencies `@hono/zod-openapi` and `@hono/swagger-ui`; `@hono/zod-validator` is no longer needed.
- `src/app.ts`, `src/routes/*`, `src/common/http/` (OpenAPI helpers, docs), `src/common/auth/`, `cloudflare.config.ts`, `.env.example`, tests, `docs/`, `README.md`.
- Deploying now requires the `SWAGGER_ENABLED`, `SWAGGER_USER` and `SWAGGER_PASSWORD` secrets to exist (`SWAGGER_ENABLED=false` and any other values while docs are off), because required secrets must be set.
