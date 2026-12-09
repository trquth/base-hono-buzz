# Tasks

## 1. Schema and service

- [x] 1.1 Create `src/schemas/notify.schema.ts`; verify `test/schemas/notify.spec.ts` covers every validation scenario, trimming and stripping unknown keys.
- [x] 1.2 Create `src/services/notify.service.ts` (`formatBuildMessage`, `notifyBuild`); verify `test/services/notify.spec.ts` uses the in-memory repository and covers each status label, the 7-character commit, the optional note and that a failing repository propagates its error.

## 2. Route

- [x] 2.1 Create `src/routes/notify.route.ts` and mount it behind the auth middleware in `src/app.ts`; verify `test/routes/notify.spec.ts` covers the successful, 422, 401, 502 and extra-field scenarios through `app.request`.
- [x] 2.2 Verify no leak: a test asserts the bot token and `NOTIFY_API_KEY` never appear in responses or console output on success and on failure paths.
- [x] 2.3 Update `docs/architecture.md` (routes table, request body), `README.md` (a `curl` example) and `docs/ai-instructions.md` if needed; verify the documented `curl` payload passes the schema.
- [x] 2.4 Run `openspec validate --all --strict`, `pnpm typecheck`, `pnpm build` and `pnpm test`; verify all pass.

## 3. Lexigram990-style message (added after reviewing the Lexigram990 workflows)

- [x] 3.1 Add the optional `project`, `actor`, `liveUrl` and `failedStage` fields to `src/schemas/notify.schema.ts`; verify `test/schemas/notify.spec.ts` covers valid, empty, non-https and too-long values.
- [x] 3.2 Rewrite `formatBuildMessage` and `notifyBuild` in `src/services/notify.service.ts` (HTML layout, escaping, sent with `{ html: true }`); verify `test/services/notify.spec.ts` covers every "Message content" and "Values cannot inject markup" scenario and the 4096 bound.
- [x] 3.3 Update `test/routes/notify.spec.ts` for the new text and the HTML option; verify the route scenarios still pass, then update `docs/architecture.md` (layout and body table), `docs/ai-instructions.md` and `README.md` (curl example).

## 4. Per-platform messages

- [x] 4.1 Render the message per platform in `src/services/notify.service.ts` (Telegram HTML, Slack mrkdwn, Discord Markdown) with escaping and limit fitting; verify `test/services/notify.spec.ts` covers the "Message in each platform's markup" and mention/link injection scenarios, including worst-case lengths.
