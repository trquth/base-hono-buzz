# Tasks

## 1. Wrapper

- [x] 1.1 Create `src/common/http/http-client.ts` (`httpRequest`, `HttpClientError`); verify `test/common/http/http-client.spec.ts` covers JSON body and headers, default and custom method, non-2xx returned as data, non-JSON and empty bodies as `invalid_json`, thrown fetch as `network`, `TimeoutError` as `timeout`, a timeout signal being passed, and that the error holds no URL, token or cause.

## 2. Use it

- [x] 2.1 Change `sendMessage` in `src/lib/telegram.ts` to use `httpRequest`; verify `test/lib/telegram.spec.ts` and the leak tests pass unchanged, and `grep -rn "fetch(" src` shows only `http-client.ts`.
- [x] 2.2 Update `docs/architecture.md`, `docs/coding-standards.md` (outbound calls go through `httpRequest`) and `docs/ai-instructions.md` (never log request URLs); verify they match the code.
- [x] 2.3 Run `openspec validate --all --strict`, `pnpm typecheck`, `pnpm build` and `pnpm test`; verify all pass.
