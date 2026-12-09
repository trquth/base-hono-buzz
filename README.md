```txt
pnpm install
cp .env.example .env   # then fill in the Telegram bot token and chat id
pnpm start:dev
```

```txt
pnpm run deploy
```

Bindings are declared in `cloudflare.config.ts`. To generate the `Env` type from it, run:

```txt
pnpm typecheck
```

The app type is `AppEnv` in `src/app.ts` (`Bindings: Env`, plus the injected `notifications` repository).

Secrets (`TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`, `NOTIFY_API_KEY`, `SWAGGER_ENABLED`, `SWAGGER_USER`, `SWAGGER_PASSWORD`) are declared in `cloudflare.config.ts`; local values live in `.env` (gitignored). `NOTIFY_API_KEY` is the bearer key callers (the GitHub Action) send to protected routes; `GET /` and `GET /health` are public.

Run the tests with:

```txt
pnpm test
```

## Sending a notification

```txt
curl -X POST "$NOTIFY_URL/notify" \
  -H "Authorization: Bearer $NOTIFY_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"status":"success","repo":"acme/app","branch":"main","commit":"0123456789abcdef","workflow":"CI","runUrl":"https://github.com/acme/app/actions/runs/1"}'
```

The optional fields `project`, `actor`, `liveUrl`, `failedStage` and `message` add lines to the message, which looks like this in Telegram:

```txt
✅ 🎉 Build succeeded
🧩 Project: app
📦 Repo: acme/app
🌿 Branch: main
🔖 Commit: 0123456
⚙️ Workflow: CI
🔗 View run
```

A failed or cancelled build starts with `❌ 🚨 Build failed` and adds `💥 Job: <failedStage> (<status>)`. The layout follows the Lexigram990 build notifications.

Answers `{ "success": true, "data": { "sent": true }, "message": "OK", "timestamp": "..." }`. Failures use `{ "success": false, "error": { "code", "message" }, "timestamp": "..." }`: 401 `UNAUTHORIZED`, 422 `VALIDATION_ERROR` (with `error.details`), 502 `TELEGRAM_ERROR` (with a `Retry-After` header when Telegram rate limits).

## GitHub Action

Call the reusable workflow after your build job (see `docs/architecture.md` for details):

```yaml
notify:
  needs: build
  if: always()
  uses: <owner>/base-hono-buzz/.github/workflows/notify.yml@main
  with:
    status: ${{ needs.build.result }}
    project: My App                # optional, defaults to the repository name
    failed_stage: Build and test   # optional, shown on failures
    live_url: https://app.example.com   # optional, shown on success
  secrets:
    NOTIFY_URL: ${{ secrets.NOTIFY_URL }}
    NOTIFY_API_KEY: ${{ secrets.NOTIFY_API_KEY }}
```

Set `NOTIFY_URL` (the deployed Worker) and `NOTIFY_API_KEY` as repository secrets. A failed notification never fails the build.

## API docs

Swagger UI is at `/docs` and the OpenAPI 3.1 document at `/docs-json`. Both answer 404 unless `SWAGGER_ENABLED=true`, and then require Basic auth (`SWAGGER_USER` / `SWAGGER_PASSWORD`) on every host except `localhost`, `127.0.0.1` and `[::1]`, where no login is asked. `.env.example` turns them on for local use; keep `SWAGGER_ENABLED=false` in production unless you need them.
