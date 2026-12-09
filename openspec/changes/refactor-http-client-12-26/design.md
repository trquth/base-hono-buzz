# Design

## Context

`sendMessage` is the only outbound caller. The bot token is part of the Telegram URL, so a raw fetch error can leak it. See proposal.md.

## Goals / Non-Goals

**Goals:**
- One place for timeout, JSON in and out, and safe failures.

**Non-Goals:**
- Retries, response streaming, non-JSON bodies, a base-URL client class.

## Decisions

- **Signature**: `httpRequest<T>(url, { method = 'GET', headers?, json?, timeoutMs = 10_000 })` returns `{ status, ok, data }`. A plain function, no state.
- **Status is data**: non-2xx is returned, not thrown, because callers (Telegram) read the body of error responses.
- **Safe errors**: failures throw `HttpClientError` with `kind` `network`, `timeout` or `invalid_json`. The URL, the original error and its `cause` are never kept.
- **Late binding**: it calls `globalThis.fetch` when invoked so tests can stub it.

## Risks / Trade-offs

- [Callers lose the underlying error for debugging] → Accepted on purpose; the `kind` is enough and nothing sensitive can leak.
