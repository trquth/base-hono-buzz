# Proposal

## Why

`src/lib/telegram.ts` calls `fetch` itself: timeout, JSON body, JSON parsing and a token-safe `try/catch`. Every future outbound call would repeat that. One wrapper in `src/common/http/` makes it reusable and keeps the "never leak the URL" rule in one place.

## What Changes

- Add `httpRequest` and `HttpClientError` in `src/common/http/http-client.ts`.
- `sendMessage` uses it instead of calling `fetch` directly. No behavior change.

## Capabilities

### New Capabilities

### Modified Capabilities

## Impact

- New `src/common/http/http-client.ts` and its test; changed `src/lib/telegram.ts`; `docs/architecture.md`, `docs/coding-standards.md`, `docs/ai-instructions.md`.
- `skip_specs: true`: the `telegram-client` behavior is unchanged.
