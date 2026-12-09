# Design

## Context

`createApp` (see `refactor-notification-repository-12-26`) mounts routes and error handling from `feat-http-contract-12-26`. Only Web APIs are available.

## Goals / Non-Goals

**Goals:**
- A small middleware that fails closed and compares in constant time.

**Non-Goals:**
- Per-caller keys, key rotation tooling, rate limiting, request signing.

## Decisions

- **Constant-time compare**: hash both the supplied and the configured key with `crypto.subtle.digest('SHA-256', ...)` and compare the two 32-byte digests with a XOR-accumulate loop. This also hides the key length. Alternative: `crypto.subtle.timingSafeEqual` (Workers-specific); rejected so the code runs in plain Vitest/Node too.
- **Scope**: the middleware is applied to the protected routes (`app.use('/notify', ...)` / the notify sub-app), not globally, so health stays public by construction.
- **Errors**: all failures throw the same `err(401, UNAUTHORIZED, 'Invalid or missing API key.')`.
- **Secret**: `NOTIFY_API_KEY` as `bindings.secret()`; an empty value never matches.

## Risks / Trade-offs

- [A single shared key] → Acceptable for one CI caller; rotate by changing the Worker secret and the GitHub secret together.
