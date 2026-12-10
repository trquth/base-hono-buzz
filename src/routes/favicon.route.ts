import { Hono } from 'hono'
import type { AppEnv } from '../app.ts'
import icon from '../../assets/icon.svg?raw'

const headers = { 'Content-Type': 'image/svg+xml', 'Cache-Control': 'public, max-age=86400' }

/**
 * The app icon, public. An image, not the JSON envelope, so these routes are plain Hono and left out of OpenAPI.
 * Browsers request `/favicon.ico` by themselves (the Swagger UI tab included); an SVG body there is fine for them.
 */
export const faviconRoute = new Hono<AppEnv>()
  .get('/favicon.svg', (c) => c.body(icon, 200, headers))
  .get('/favicon.ico', (c) => c.body(icon, 200, headers))
