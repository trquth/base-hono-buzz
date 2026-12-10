import { bindings, defineConfig } from 'cf/config'
import * as entrypoint from './src/index.ts' with { type: 'cf-worker' }

export default defineConfig({
  worker: {
    // The Worker's name: deployed at https://buzz.<account-subdomain>.workers.dev
    name: 'buzz',
    compatibilityDate: '2026-10-06',
    entrypoint,
    env: {
      // Secrets: local values go in .env (see .env.example).
      TELEGRAM_BOT_TOKEN: bindings.secret(),
      TELEGRAM_CHAT_ID: bindings.secret(),
      // Optional platforms: a webhook URL that is unset (or not on the platform's own host) leaves that platform off.
      SLACK_WEBHOOK_URL: bindings.secret(),
      DISCORD_WEBHOOK_URL: bindings.secret(),
      NOTIFY_API_KEY: bindings.secret(),
      // API docs (/docs, /docs-json): off unless SWAGGER_ENABLED is "true"; then behind Basic auth.
      SWAGGER_ENABLED: bindings.secret(),
      SWAGGER_USER: bindings.secret(),
      SWAGGER_PASSWORD: bindings.secret()
    }
  }
})
