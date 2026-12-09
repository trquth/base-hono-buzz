/** The chat platforms a notification can go to. */
export const PLATFORMS = ['telegram', 'slack', 'discord'] as const

export type Platform = (typeof PLATFORMS)[number]
