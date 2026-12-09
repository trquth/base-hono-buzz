# Tasks

## 1. Client

- [x] 1.1 Create `src/lib/slack.ts`, `src/repositories/slack-notification.repository.ts` and add `lenient` to `httpRequest`; verify `test/lib/slack.spec.ts` and `test/common/http/http-client.spec.ts` cover every scenario of the spec, including no URL in errors.
- [x] 1.2 Run `openspec validate --all --strict`, `pnpm typecheck`, `pnpm build` and `pnpm test`; verify all pass.
