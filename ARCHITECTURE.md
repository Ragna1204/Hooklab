# HookLab Architecture

## Monorepo

- `apps/web`: React 19, Vite, Tailwind CSS
- `apps/api`: Express 5, Mongoose, MongoDB
- `packages/shared`: reserved for shared JavaScript modules

## Hosting

`API_BASE_URL` is the Express upstream origin. The local Vite `/api` proxy and the Vercel `/api` rewrite target the API proxy function; that function reads `API_BASE_URL` at runtime to reach Render. The browser uses `VITE_API_BASE_URL=/api`, preserving same-origin requests. Static Vercel rewrite destinations cannot be configured from project environment variables, so the checked-in rewrite targets the local serverless proxy instead of embedding a Render hostname.

`PUBLIC_WEBHOOK_BASE_URL` is the direct, public Render origin used to construct public webhook URLs. It must never point at the Vercel API proxy. `CLIENT_URL` is the browser origin used for CORS and strict Origin checks. These settings are deliberately distinct even if production hostnames share a domain.

For Vercel deployments, configure `API_BASE_URL` to the Render API origin, `VITE_API_BASE_URL=/api`, and `VITE_PUBLIC_WEBHOOK_BASE_URL` to the direct Render origin. On Render, configure `PUBLIC_WEBHOOK_BASE_URL` to the Render service's own public origin and `CLIENT_URL` to the Vercel app origin. Replace local development values with the deployment's actual hostnames; do not commit guessed hostnames.

## Authentication

Registration and login validate JSON bodies with Zod, normalize email to lowercase, and hash passwords with bcrypt. The User model has a unique normalized email index, timestamps, and a `passwordHash` field excluded from default queries and public responses.

The API signs one-hour HS256 JWTs using `JWT_SECRET`; tokens are stored only in an HTTP-only cookie. The cookie is `SameSite=Lax`, uses `Secure` in production, and is scoped to `/api`. The browser never stores JWTs in localStorage. Auth mutations require an exact allowed Origin and registration/login have separate rate limits. The Vercel same-origin `/api` proxy forwards cookie headers.

The session is stateless: logout clears the browser cookie, while any copied JWT remains valid until its one-hour expiry. There is no refresh-token or server-side revocation system in this milestone.

## Planned Request History and Replay

These are approved future behaviors, not implemented in Milestone 1:

- Deleting a hook endpoint will soft-delete the endpoint and preserve its captured request history.
- Request records/history can be deleted independently of the endpoint; clearing request history does not require deleting the endpoint.
- The MVP will not automatically expire request records. Once request capture exists, they remain until users clear history themselves and consume MongoDB storage in the meantime.
- Sensitive headers will be redacted from captured requests. Replay cannot reproduce the original values of redacted headers.
- Request capture, retention/deletion controls, and replay are planned and are not implemented yet.

## Security

- Helmet security headers
- CORS allowlist derived from `CLIENT_URL` and `ALLOWED_ORIGINS`
- Strict state-changing Origin checks
- bcrypt password hashing and rate-limited registration/login
- One-hour HS256 JWT sessions in HTTP-only, `SameSite=Lax` cookies, marked `Secure` in production
- Cookie-backed current-user lookup and protected frontend routes; JWTs are not stored in browser storage
