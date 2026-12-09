import { describe, expect, it } from 'vitest'
import { createNotifiers } from '../../../src/common/notify/notifiers.ts'

const SLACK = 'https://hooks.slack.com/services/T000/B000/secret'
const DISCORD = 'https://discord.com/api/webhooks/123/secret'
const platforms = (env: Parameters<typeof createNotifiers>[0]) => createNotifiers(env).map((n) => n.platform)

describe('createNotifiers', () => {
  it('builds every configured platform, Telegram first', () => {
    expect(
      platforms({ TELEGRAM_BOT_TOKEN: 't', TELEGRAM_CHAT_ID: 'c', SLACK_WEBHOOK_URL: SLACK, DISCORD_WEBHOOK_URL: DISCORD })
    ).toEqual(['telegram', 'slack', 'discord'])
  })

  it('leaves out a platform whose secrets are missing or empty', () => {
    expect(platforms({})).toEqual([])
    expect(platforms({ TELEGRAM_BOT_TOKEN: 't', TELEGRAM_CHAT_ID: '' })).toEqual([])
    expect(platforms({ TELEGRAM_BOT_TOKEN: 't' })).toEqual([])
    expect(platforms({ SLACK_WEBHOOK_URL: '', DISCORD_WEBHOOK_URL: '' })).toEqual([])
  })

  it.each([
    'http://hooks.slack.com/services/T/B/x',
    'https://evil.example/services/T/B/x',
    'https://hooks.slack.com.evil.example/services/T/B/x',
    'https://hooks.slack.com/other/path',
    'not a url'
  ])('rejects the Slack webhook %s', (url) => {
    expect(platforms({ SLACK_WEBHOOK_URL: url })).toEqual([])
  })

  it.each([
    'http://discord.com/api/webhooks/1/x',
    'https://evil.example/api/webhooks/1/x',
    'https://discord.com.evil.example/api/webhooks/1/x',
    'https://discord.com/other',
    'nope'
  ])('rejects the Discord webhook %s', (url) => {
    expect(platforms({ DISCORD_WEBHOOK_URL: url })).toEqual([])
  })

  it('accepts the legacy discordapp.com host', () => {
    expect(platforms({ DISCORD_WEBHOOK_URL: 'https://discordapp.com/api/webhooks/1/x' })).toEqual(['discord'])
  })
})
