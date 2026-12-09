# Tasks

## 1. Platforms and registry

- [x] 1.1 Add `src/common/notify/platform.ts`, `text.ts`, the `platform` member on `NotificationRepository` and the fake, and rename `SendOptions.html` to `markup`; verify existing client and repository tests pass.
- [x] 1.2 Add `src/common/notify/notifiers.ts` and use it in `src/app.ts` (`notifiers`); verify `test/common/notify/notifiers.spec.ts` and `test/app.spec.ts` cover the "Platforms are configured on the server" scenarios.

## 2. Fan-out

- [x] 2.1 Add `src/services/notify-targets.ts` (`selectTargets`, `deliver`) and the error codes; verify `test/services/notify-targets.spec.ts` covers selection, 422, 503, partial and total failure.
- [x] 2.2 Add `platforms` to both schemas and use the fan-out in both routes, with `results` and the delivery responses in OpenAPI; verify `test/routes/platforms.spec.ts` covers every scenario including 401 first and no secret leaks.

## 3. Config and docs

- [x] 3.1 Add `SLACK_WEBHOOK_URL` and `DISCORD_WEBHOOK_URL` to `cloudflare.config.ts` and `.env.example`; verify `pnpm typecheck` generates the `Env` type.
- [x] 3.2 Update `README.md`, `docs/architecture.md`, `docs/coding-standards.md`, `docs/ai-instructions.md` and `docs/deployment.md`; verify the documented payloads match the schemas.
- [x] 3.3 Run `openspec validate --all --strict`, `pnpm typecheck`, `pnpm build` and `pnpm test`; verify all pass.
