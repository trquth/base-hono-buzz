import { bindings, defineConfig } from 'cf/config'
import * as entrypoint from './src/index.ts' with { type: 'cf-worker' }

export default defineConfig({
  worker: {
    name: 'base-hono-telegram-notifier',
    compatibilityDate: '2026-10-06',
    entrypoint,
    env: {
      // Secrets: local values go in .env (see .env.example).
      TELEGRAM_BOT_TOKEN: bindings.secret(),
      TELEGRAM_CHAT_ID: bindings.secret(),
      NOTIFY_API_KEY: bindings.secret()
    }
  }
})
