<div align="center">

<img src="assets/icon.svg" width="96" alt="">

# Base Hono Buzz

**Build notifications for Telegram, Slack and Discord.**

A small Hono API on Cloudflare Workers that sends build results to the chat platforms you use. A GitHub Action (or any caller) posts a build report and it reaches every configured platform in a Lexigram990-style message, written in each platform's own markup. A second endpoint sends custom content. Pick the platforms per request, one failing platform never blocks the others, bearer auth, one response envelope, Swagger docs and tests.

<a href="https://hono.dev"><img src="https://img.shields.io/badge/Hono-5-E36002.svg?logo=hono&logoColor=white" alt="Hono" /></a>
<a href="https://workers.cloudflare.com"><img src="https://img.shields.io/badge/Cloudflare-Workers-F38020.svg?logo=cloudflare&logoColor=white" alt="Cloudflare Workers" /></a>
<a href="https://www.typescriptlang.org"><img src="https://img.shields.io/badge/TypeScript-3178C6.svg?logo=typescript&logoColor=white" alt="TypeScript" /></a>
<a href="https://zod.dev"><img src="https://img.shields.io/badge/Zod-4-3E67B1.svg?logo=zod&logoColor=white" alt="Zod" /></a>
<a href="https://core.telegram.org/bots/api"><img src="https://img.shields.io/badge/Telegram-Bot_API-26A5E4.svg?logo=telegram&logoColor=white" alt="Telegram" /></a>
<a href="https://api.slack.com/messaging/webhooks"><img src="https://img.shields.io/badge/Slack-Webhooks-4A154B.svg?logo=slack&logoColor=white" alt="Slack" /></a>
<a href="https://discord.com/developers/docs/resources/webhook"><img src="https://img.shields.io/badge/Discord-Webhooks-5865F2.svg?logo=discord&logoColor=white" alt="Discord" /></a>
<br />
<a href="https://pnpm.io"><img src="https://img.shields.io/badge/pnpm-F69220.svg?logo=pnpm&logoColor=white" alt="pnpm" /></a>
<a href="https://vitest.dev"><img src="https://img.shields.io/badge/tested_with-Vitest-6E9F18.svg?logo=vitest&logoColor=white" alt="Vitest" /></a>
<a href="https://swagger.io"><img src="https://img.shields.io/badge/docs-OpenAPI_3.1-85EA2D.svg?logo=swagger&logoColor=black" alt="OpenAPI" /></a>

[Features](#-features) ·
[Platforms](#-platforms) ·
[Quick start](#-quick-start) ·
[Run locally](#-run-locally) ·
[Build](#-build-and-check) ·
[API](#-api-reference) ·
[GitHub Action](#-github-action) ·
[API docs](#-api-docs) ·
[Commands](#-command-reference)

</div>

---

## ✨ Features

| | Endpoint | What it does |
|---|---|---|
| 📣 | `POST /notify` | Send a **build report** (status, repo, branch, commit, workflow, run link) to every configured platform, or the ones you name in `platforms`. Lexigram990-style message in each platform's markup |
| ✍️ | `POST /notify/custom` | Send **your own content** as plain text (any platform) or Telegram HTML |
| 🙋 | `POST /notify/telegram/me` | Like `/notify/telegram/messages` (HTML, MarkdownV2 or plain; photo; inline buttons) **with your own bot, to the owner's chat**: no chat id to pass |
| 🎯 | `POST /notify/{telegram,slack,discord}/build` and `/custom` | The same two APIs for **one platform only** |
| 🧩 | `POST /notify/telegram/messages` | Send a Telegram message with **dynamic content** (HTML, MarkdownV2 or plain; photo; inline buttons) **with your own bot to any chat** |
| 🩺 | `GET /health` | Public health check |
| 🏠 | `GET /` | Public, answers like `/health` |
| 🔔 | `GET /favicon.svg`, `GET /favicon.ico` | Public app icon (`assets/icon.svg`), served as `image/svg+xml` |
| 📖 | `/docs`, `/docs-json` | Swagger UI and the OpenAPI 3.1 document. Off unless `SWAGGER_ENABLED=true` |

The notify routes need `Authorization: Bearer <NOTIFY_API_KEY>`. The key is compared in constant time and the check runs before the body is validated. The destinations are fixed by the server, so a caller can only pick among the platforms you configured, never a chat, channel or webhook; the one exception is `POST /notify/telegram/messages`, which sends with the bot and to the chat named in its body (see [Telegram messages](#telegram-messages-post-notifytelegrammessages)).

Every response except the favicon uses one envelope: `{ success, data, message, timestamp }`, or `{ success: false, error: { code, message, details? }, timestamp }`. Clients branch on `error.code`: `UNAUTHORIZED`, `VALIDATION_ERROR`, `TELEGRAM_ERROR`, `SLACK_ERROR`, `DISCORD_ERROR`, `NOTIFICATION_ERROR`, `NOT_CONFIGURED`.

## 🌐 Platforms

A platform is on when its secrets are set; leave the others unset and they are off. Webhook URLs are only accepted when they are https on the platform's own host.

| | Platform | Secrets | Message markup | Limit |
|---|---|---|---|---|
| ✈️ | **Telegram** | `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` | HTML (`<b>`, `<a>`) | 4096 |
| 💬 | **Slack** | `SLACK_WEBHOOK_URL` (`https://hooks.slack.com/services/...`) | mrkdwn (`*bold*`, `<url\|text>`) | 3000 |
| 🎮 | **Discord** | `DISCORD_WEBHOOK_URL` (`https://discord.com/api/webhooks/...`) | Markdown (`**bold**`, `[text](<url>)`), mentions disabled | 2000 |

- **Telegram**: create a bot with [@BotFather](https://t.me/BotFather) and add it to the chat; the chat id is negative for groups.
- **Slack**: create an [incoming webhook](https://api.slack.com/messaging/webhooks) for the channel.
- **Discord**: channel settings → Integrations → Webhooks → copy the webhook URL.

## 🚀 Quick start

```bash
pnpm install
cp .env.example .env     # fill the API key and the platforms you use
pnpm start:dev
```

Open the Swagger UI printed by the dev server at `/docs`.

> [!NOTE]
> You need at least one platform from the table above. Generate the API key with `pnpm generate:key`.

## 💻 Run locally

1. **Install dependencies**

   ```bash
   pnpm install
   ```

2. **Configure the environment**

   ```bash
   cp .env.example .env
   ```

   | Variable | Required | Purpose |
   |---|---|---|
   | `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` | for Telegram | The bot token from BotFather and the chat that receives the messages. Never logged or returned |
   | `SLACK_WEBHOOK_URL` | for Slack | The Slack incoming webhook URL. Never logged or returned |
   | `DISCORD_WEBHOOK_URL` | for Discord | The Discord webhook URL. Never logged or returned |
   | `NOTIFY_API_KEY` | yes | The bearer key callers send (32 or more random characters): one key for every endpoint and platform. Without it every protected call answers 401 |
   | `SWAGGER_ENABLED` | no | `true` turns on `/docs` and `/docs-json`; otherwise they answer 404 |
   | `SWAGGER_USER`, `SWAGGER_PASSWORD` | with Swagger | Basic auth for the docs on every host except localhost |

   Secrets are declared in `cloudflare.config.ts`; local values live in `.env` (gitignored). With no platform configured, notify calls answer 503 `NOT_CONFIGURED`. In production every secret is a required binding: set a platform you don't use to a placeholder such as `disabled` (see `docs/deployment.md`).

3. **Start the dev server**

   ```bash
   pnpm start:dev
   ```

> [!TIP]
> The docs ask for no login on `localhost`, `127.0.0.1` and `[::1]`. On any other host they need `SWAGGER_USER` and `SWAGGER_PASSWORD`.

## 🧪 Build and check

```bash
pnpm typecheck   # generates the Env type from cloudflare.config.ts, then runs tsc
pnpm build
pnpm test
```

The app type is `AppEnv` in `src/app.ts` (`Bindings: Env`, plus the injected `notifiers` and `messenger`). Tests use in-memory fakes and mocked `fetch`, so they never call the real Telegram, Slack or Discord APIs.

## 🔗 API reference

### Build notification: `POST /notify`

```bash
curl -X POST "$NOTIFY_URL/notify" \
  -H "Authorization: Bearer $NOTIFY_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"status":"success","repo":"acme/app","branch":"main","commit":"0123456789abcdef","workflow":"CI","runUrl":"https://github.com/acme/app/actions/runs/1"}'
```

| Field | Rule |
|---|---|
| `status` | `success`, `failure` or `cancelled` |
| `repo`, `branch`, `workflow` | required, at most 200 characters |
| `commit` | required, at most 64 characters; the message shows the first 7 |
| `runUrl` | required https URL |
| `message`, `project`, `actor`, `liveUrl`, `failedStage` | optional extra lines (`liveUrl` is https) |
| `platforms` | optional list of `telegram`, `slack`, `discord`; omitted means every configured platform |

The message looks like this (Telegram shows the headline in bold and "View run" as a link; Slack and Discord the same in their own markup):

```txt
✅ 🎉 Build succeeded
🧩 Project: app
📦 Repo: acme/app
🌿 Branch: main
🔖 Commit: 0123456
⚙️ Workflow: CI
🔗 View run
```

A failed or cancelled build starts with `❌ 🚨 Build failed` and adds `💥 Job: <failedStage> (<status>)`. The layout follows the Lexigram990 build notifications. Every value is escaped for the platform, so a branch name cannot add a link, a `@channel` or an `@everyone`, and the message is fitted to the platform limit (the note is shortened first) so the run link stays whole.

### Custom content: `POST /notify/custom`

```bash
curl -X POST "$NOTIFY_URL/notify/custom" \
  -H "Authorization: Bearer $NOTIFY_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"text":"<b>Deploy</b> finished in 42s","format":"html"}'
```

| Field | Rule |
|---|---|
| `text` | required, 1 to 4096 characters |
| `format` | `plain` (default, shown as written on every platform) or `html` (Telegram only) |
| `platforms` | optional list of `telegram`, `slack`, `discord`; omitted means every configured platform |

> [!WARNING]
> `format: "html"` is Telegram's HTML subset, sent as given: you own the markup, and malformed HTML is rejected by Telegram. It answers 422 if the request also targets Slack or Discord (use `platforms: ["telegram"]`). Plain text longer than a platform's limit is shortened with "…".

### Notify me: `POST /notify/telegram/me`

```bash
curl -X POST "$NOTIFY_URL/notify/telegram/me" \
  -H "Authorization: Bearer $NOTIFY_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"botToken":"123456789:AAExampleExampleExampleExample","text":"<b>Backup</b> finished","parseMode":"HTML","buttons":[[{"text":"Open","url":"https://example.com"}]]}'
```

The body is the one of [`POST /notify/telegram/messages`](#telegram-messages-post-notifytelegrammessages) **without `chatId`**: `botToken`, `text`, and optionally `parseMode` (`HTML` default, `MarkdownV2`, `plain`), `photoUrl` and `buttons`, with the same rules. The message always goes to the server's own chat (`TELEGRAM_CHAT_ID`), so no chat id can be passed, and the bot must already have been started in that chat. You own the markup for `HTML` and `MarkdownV2`. The token is never echoed or logged. Answers `{ sent: true, messageId }`; 503 `NOT_CONFIGURED` if the server has no chat id.

### One platform: `POST /notify/<platform>/build` and `/custom`

`<platform>` is `telegram`, `slack` or `discord`. The bodies are the same as above without `platforms` (and without `format` on Slack and Discord, which only send plain text). The message goes to that platform only.

```bash
curl -X POST "$NOTIFY_URL/notify/slack/build" \
  -H "Authorization: Bearer $NOTIFY_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"status":"success","repo":"acme/app","branch":"main","commit":"0123456789abcdef","workflow":"CI","runUrl":"https://github.com/acme/app/actions/runs/1"}'

curl -X POST "$NOTIFY_URL/notify/discord/custom" \
  -H "Authorization: Bearer $NOTIFY_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"text":"Deploy finished in 42s"}'
```

Success answers `data: { "sent": true, "platform": "slack" }`. A platform that is not configured answers 503 `NOT_CONFIGURED`, and a failed delivery answers that platform's own error (`SLACK_ERROR`, ...) with `Retry-After` when it rate limits.

### API key

Every notify endpoint, for every platform, takes the same header: `Authorization: Bearer $NOTIFY_API_KEY`. An unset or empty server key refuses everything.

### Telegram messages: `POST /notify/telegram/messages`

For any project with its own Telegram bot: buzz sends **with the bot you pass** to **the chat you pass**, so presses on its inline buttons still reach your bot's webhook. Buzz keeps no per-project config, so a new project needs no change here.

```bash
curl -X POST "$NOTIFY_URL/notify/telegram/messages" \
  -H "Authorization: Bearer $NOTIFY_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"botToken":"'"$MY_BOT_TOKEN"'","chatId":"-1001234567890","text":"<b>Daily report</b>","buttons":[[{"text":"Details","callbackData":"details"}]]}'
```

| Field | Rule |
|---|---|
| `botToken` | required, your bot's token from @BotFather (`<bot id>:<secret>`); never echoed |
| `chatId` | required, a numeric chat id (negative for groups, string or number) or `@channel_name` |
| `text` | required, 1 to 4096 characters; with `photoUrl` it is the caption, at most 1024 |
| `parseMode` | `HTML` (default) or `MarkdownV2`, sent as given (you escape your own values), or `plain`, shown as written |
| `photoUrl` | optional https image URL: sends a photo |
| `buttons` | optional inline keyboard, 1 to 10 rows of 1 to 8 `{ text, callbackData }` (at most 64 bytes) or `{ text, url }` (https) |

Success answers `data: { "sent": true, "messageId": 42 }`; the bot token and chat id are never returned. Link previews are off.

| Status | `error.code` | When |
|---|---|---|
| 401 | `UNAUTHORIZED` | Missing or wrong `NOTIFY_API_KEY` |
| 422 | `VALIDATION_ERROR` | Invalid body (including a malformed `botToken` or `chatId`); `error.details` lists each field |
| 502 | `TELEGRAM_ERROR` | Telegram refused the message (unknown token or chat, malformed markup) or could not be reached; `Retry-After` when it rate limits |

**Client.** Copy [`clients/buzz-client.ts`](clients/buzz-client.ts) into your project (it only needs `fetch`):

```ts
const buzz = createBuzzClient({ baseUrl: env.BUZZ_URL, apiKey: env.BUZZ_API_KEY, botToken: env.TELEGRAM_BOT_TOKEN })
const { messageId } = await buzz.sendTelegramMessage({ chatId: env.TELEGRAM_CHAT_ID, text: html, buttons })
// a message may pass its own botToken; throws BuzzError { status, code, retryAfterSeconds } on failure
```

Your project keeps its own webhook and `answerCallbackQuery`; buzz only sends.

### Responses

Pick platforms in the body, for example `"platforms": ["slack", "discord"]`.

Success (at least one platform sent) answers `{ "success": true, "data": { "sent": true, "results": { "slack": "sent", "discord": "failed" } }, "message": "OK", "timestamp": "..." }`. A platform that fails never blocks the others, so check `results` if you need every one.

| Status | `error.code` | When |
|---|---|---|
| 401 | `UNAUTHORIZED` | Missing or wrong bearer key |
| 422 | `VALIDATION_ERROR` | Invalid body; `error.details` lists each field |
| 422 | `VALIDATION_ERROR` | also when `platforms` names one that is not configured, or `html` is sent to Slack or Discord |
| 502 | `TELEGRAM_ERROR`, `SLACK_ERROR`, `DISCORD_ERROR` | The only targeted platform failed; a `Retry-After` header is set when it rate limits |
| 502 | `NOTIFICATION_ERROR` | Several platforms were targeted and all failed; `error.platforms` lists `{ platform, code }` for each |
| 503 | `NOT_CONFIGURED` | No platform is configured on the server |

## ✅ GitHub Action

Call the reusable workflow after your build job. It sends the build report to Telegram (`POST /notify/telegram/build`); see `docs/architecture.md` for details:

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

Set `NOTIFY_URL` (the deployed Worker, `https://buzz.tranquthien.workers.dev`) and `NOTIFY_API_KEY` as repository secrets in the calling repository. A failed notification never fails the build.

## 🚢 CI and automatic deploys

Pushing a version tag on `main` deploys the Worker. `.github/workflows/deploy.yml` runs three jobs:

1. **Typecheck, test and build** (`verify`): checks the tagged commit is on `main`, installs with the frozen lockfile, runs `pnpm typecheck`, `pnpm test` and `pnpm build`, and keeps the build.
2. **Deploy to Cloudflare** (`deploy`, environment `production`): checks the Cloudflare secrets are set (and names any that are missing), dry-runs the build and deploys it with `cf deploy --prebuilt`.
3. **Report the result** (`notify`): sends the outcome to Telegram through `notify.yml` (`POST /notify/telegram/build` on `https://buzz.tranquthien.workers.dev`, with `BUZZ_NOTIFY_API_KEY`). It never fails the run.

Only tags like `v1.2.3` deploy (`vtest`, `v1.2` and `v1.2.3-rc` do not). Deploys never overlap. A manual run (Actions → Deploy to Cloudflare → Run workflow) deploys the current `main`.

### Release with one command

```bash
pnpm release            # patch, or the version in package.json when it is ahead of the last tag
pnpm release minor      # or: patch | major | 1.2.0 | current
pnpm release --dry-run  # run the checks and show what would happen, change nothing
```

`pnpm release` checks you are on an up-to-date `main` with a clean tree, runs install, typecheck, test and build, asks `Release vX.Y.Z? [y/N]`, commits `chore(release): vX.Y.Z`, tags it and pushes `main` and the tag together. Pushing the tag starts the deploy. Options: `--no-bump` (tag HEAD, no release commit), `--skip-checks`, `--yes` (no prompt; needs no terminal).

### One-time setup

| Where | Name | Value |
|---|---|---|
| Repository secret | `BUZZ_CLOUDFLARE_API_TOKEN` | Cloudflare API token with **Edit Cloudflare Workers**, scoped to your account |
| Repository secret | `BUZZ_CLOUDFLARE_ACCOUNT_ID` | Your Cloudflare account id |
| Repository secrets | `BUZZ_TELEGRAM_BOT_TOKEN`, `BUZZ_TELEGRAM_CHAT_ID`, `BUZZ_SLACK_WEBHOOK_URL`, `BUZZ_DISCORD_WEBHOOK_URL`, `BUZZ_NOTIFY_API_KEY`, `BUZZ_SWAGGER_ENABLED`, `BUZZ_SWAGGER_USER`, `BUZZ_SWAGGER_PASSWORD` | The Worker's secrets; every deploy uploads them (without the `BUZZ_` prefix), so the first deploy creates the Worker with them. Unused platform: `disabled` |

The deploy reports to Telegram with `BUZZ_NOTIFY_API_KEY` on the Worker it deploys, so this repository needs no `NOTIFY_URL` or `NOTIFY_API_KEY`. Details in `docs/deployment.md`.

## 🧭 Script manager

`pnpm manage` opens a numbered menu of the everyday commands; `pnpm manage <action>` runs one directly (`pnpm manage help` lists them). It only calls the existing scripts, so their own checks and confirmations still apply.

| Action | What it does |
|---|---|
| `dev` | Start the dev server (`pnpm start:dev`; it prints its URL, the port can vary) |
| `docs` | Open Swagger UI for a base URL |
| `health` | `GET /health` on a base URL (local or deployed) |
| `env` | Show which environment variables are set (values are never shown) |
| `key` | Print a new `NOTIFY_API_KEY` |
| `check` | Type check, test and build (what CI and releases run) |
| `typecheck`, `test`, `build`, `install` | One of those steps |
| `release-dry` | Rehearse a release (changes nothing) |
| `release` | Release and deploy to production (asks before it pushes) |

## 📖 API docs

Swagger UI is at `/docs` and the OpenAPI 3.1 document at `/docs-json`. Both answer 404 unless `SWAGGER_ENABLED=true`, and then require Basic auth on every host except localhost. `.env.example` turns them on for local use; keep `SWAGGER_ENABLED=false` in production unless you need them.

## 🧰 Command reference

| Command | What it does |
|---|---|
| `pnpm start:dev` | Run the Worker locally with `cf dev` |
| `pnpm typecheck` | Generate the `Env` type, then type-check |
| `pnpm build` | Build with `cf build` |
| `pnpm test` | Run the Vitest suite |
| `pnpm generate:key` | Print a new random `NOTIFY_API_KEY` (nothing is written; paste it into `.env` and the GitHub secrets `BUZZ_NOTIFY_API_KEY` and `NOTIFY_API_KEY`) |
| `pnpm release [patch\|minor\|major\|x.y.z] [--dry-run]` | Check, bump, tag and push a release; the tag deploys the Worker |
| `pnpm manage [action]` | Interactive menu of the everyday commands |
| `pnpm run deploy` | Deploy from your machine with `cf deploy` (releases normally go through the tag workflow) |

## 🏗️ Project structure

```txt
src/
  app.ts            createApp, AppEnv, routes and middleware
  routes/           health, notify, custom-notify, platform (per-platform endpoints), telegram-message
  services/         build message per platform, custom content, target selection and delivery, direct Telegram messages
  repositories/     NotificationRepository + Telegram, Slack and Discord; MessageRepository + Telegram
  schemas/          Zod request schemas
  lib/              telegram.ts, slack.ts, discord.ts platform clients
  common/           http envelope, errors, client, docs, auth, notify registry, test fakes
clients/            buzz-client.ts: the client projects copy to call /notify/telegram/messages
scripts/            release.sh, manage.sh, generate-api-key.mjs, lib/ui.sh
docs/               architecture, coding standards, deployment, AI rules
openspec/           specs and changes
test/               Vitest suites
```

See `docs/` for the architecture and rules.
