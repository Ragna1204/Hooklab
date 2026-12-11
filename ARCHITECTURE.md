# HookLab Architecture

## Monorepo

- `apps/web`: React 19, Vite, Tailwind CSS
- `apps/api`: Express 5, Mongoose, MongoDB
- `packages/shared`: reserved for shared JavaScript modules

## Hosting

The browser API uses `API_BASE_URL`. In Vercel production it should remain same-origin `/api`, rewritten to the Render API host. Public webhook URLs use `PUBLIC_WEBHOOK_BASE_URL` directly and bypass the Vercel proxy.

## Milestone 1 Security

- Helmet security headers
- CORS allowlist derived from `CLIENT_URL` and `ALLOWED_ORIGINS`
- Strict state-changing Origin checks
- HTTP-only, `Secure`, `SameSite=Lax` cookie settings reserved for future authentication
- No authentication or protected routes yet
