# Tasks

## 1. Icon

- [x] 1.1 Add `assets/icon.svg` from `base-hono-buzz.svg` without the `<metadata>` block, `xmlns:c2pa` and `width`/`height`; keep `viewBox` and `<title>`.
- [x] 1.2 Add `src/types/raw.d.ts` declaring `*.svg?raw` as a string module; verify `pnpm typecheck` passes.

## 2. Routes

- [x] 2.1 Create `src/routes/favicon.route.ts` (`faviconRoute`: GET `/favicon.svg` and `/favicon.ico`, `image/svg+xml`, `Cache-Control: public, max-age=86400`) and mount it in `src/app.ts` outside `/notify/*`.
- [x] 2.2 Add `test/routes/favicon.spec.ts` covering every scenario of the `app-icon` spec.

- [x] 2.3 Render the `/docs` page in `src/common/http/docs.ts` with its own `<head>` linking Swagger's default favicons from the `swagger-ui-dist` CDN (body from `SwaggerUI`); test in `test/routes/favicon.spec.ts`.

## 3. Docs and gates

- [x] 3.1 Docs: update `docs/architecture.md` (folder table, routes table, the non-envelope exception), `docs/coding-standards.md` (Routes) and `README.md` (icon at the top, routes table).
- [x] 3.2 `openspec validate --all --strict`, `pnpm typecheck && pnpm build && pnpm test`.
