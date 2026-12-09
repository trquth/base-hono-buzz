# Design

## Context

Routes are plain Hono sub-apps validated with `@hono/zod-validator` and the shared `validationHook`; shared HTTP code lives in `src/common/http/`. See proposal.md.

## Goals / Non-Goals

**Goals:**
- One definition per route that drives validation, types and docs.
- Docs that are off by default and protected when on.

**Non-Goals:**
- Client SDK generation, versioned specs, CORS.

## Decisions

- **`@hono/zod-openapi` + `@hono/swagger-ui`** (official Hono packages, Zod 4 compatible). Routes become `OpenAPIHono` sub-apps with `createRoute`; `app.route()` merges their definitions. Alternative: hand-written JSON; rejected because it drifts.
- **Validation unchanged**: `OpenAPIHono({ defaultHook: validationHook })` keeps the 422 `details` behavior, and the malformed-JSON 400 is still mapped by `error-handler.ts`. `@hono/zod-validator` is removed.
- **Shared response schemas** in `src/common/http/openapi.ts`: `successEnvelopeSchema(data)` and `errorEnvelopeSchema`, so every route documents the same envelopes.
- **Docs gating** in `src/common/http/docs.ts` (`mountDocs(app)`): routes are always registered, and one middleware answers 404 unless `SWAGGER_ENABLED === 'true'`, then checks Basic auth with the constant-time compare extracted to `src/common/auth/safe-equal.ts`. The 404 comes first so a disabled deployment reveals nothing. Empty credentials fail closed with 401.
- **Bindings**: all three are `bindings.secret()`. A `bindings.text('false')` var was tried first, but a text binding is a fixed value from `cloudflare.config.ts` and cannot be changed per environment (a smoke check with `SWAGGER_ENABLED=true` in `.env` still answered 404). Secrets can be set locally and with the `cf` CLI. Alternative: optional secrets; not available with the current helper, so all three must exist (any value) at deploy time.
- **Security scheme**: registered as `Bearer` (http, bearer) in `createApp`; only `/notify` lists it.
- **No login on localhost**: after the enabled check, `docsGate` calls `next()` without credentials when `new URL(c.req.url).hostname` is exactly `localhost`, `127.0.0.1` or `[::1]` (exact match, so `localhost.example.com` does not qualify). A deployed Worker is reached by its public hostname, never localhost. No extra binding. Alternatives: an extra `SWAGGER_SKIP_AUTH` flag (adds a required secret) or the flag alone (one mistaken production value would open the docs); both rejected. The URL, not the `Host` header, is used.
- **Swagger UI** loads its assets from a CDN; acceptable for an operator-only page.

## Risks / Trade-offs

- [Route rewrite could change behavior] → The existing 103 tests must pass untouched, plus a spec test that each scenario above holds.
- [Required secrets block deploys with docs off] → Documented in deployment.md and `.env.example`.
- [A local-looking hostname in production] → Relies on the platform routing by hostname; the exact-match rule and the `SWAGGER_ENABLED` switch (off by default) limit the exposure. Revisit with an explicit flag if the Worker is ever fronted by something that rewrites the URL host.
