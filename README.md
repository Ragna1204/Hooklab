# HookLab

HookLab is a MERN webhook debugging SaaS. Milestones 1 and 2 establish the foundation and account authentication.

## Milestone 1 Scope

- npm monorepo for a Vite React frontend and Express backend
- ES modules
- Tailwind CSS foundation
- Environment-driven local and production configuration
- MongoDB/Mongoose connection handling
- API health endpoints
- Vercel `/api` rewrite configuration for Render
- Registration, login, logout and current-user authentication API
- React login/registration pages, session context, protected app route and logout

Hook management, request capture/history, retention/deletion controls, replay, and dashboard features are not implemented yet.

## Authentication

- `POST /api/auth/register`: validate and create an account; return a public user object and set the session cookie.
- `POST /api/auth/login`: verify credentials and set the session cookie.
- `POST /api/auth/logout`: clear the session cookie.
- `GET /api/auth/me`: return the signed-in user; returns `401` without a valid session.

Passwords are hashed with bcrypt. JWTs are kept in an HTTP-only cookie and never placed in browser storage. The cookie uses `SameSite=Lax` and is `Secure` in production. Registration and login are rate limited; state-changing auth routes require an allowed `Origin`.

## Local Authentication Setup

Copy `apps/api/.env.example` to `apps/api/.env` and set `JWT_SECRET` to a random secret of at least 32 bytes. For example, generate one with:

```powershell
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Set `MONGODB_URI` to a reachable MongoDB instance before registering users. Never commit `.env` files or use the example placeholder as a production secret.

## Planned Request Retention

Once request capture exists, saved request logs will consume MongoDB storage. The MVP will not automatically expire or delete captured requests, so users must clear request history themselves to reclaim storage. Request capture, retention/deletion controls, and replay are planned features, not available in Milestone 1.

## Environment Boundaries

- `API_BASE_URL`: Express API origin. The local Vite proxy and Vercel serverless proxy use this as their upstream. Configure it in Vercel to the deployed Render service origin (for example, `https://hooklab-api.onrender.com`).
- `VITE_API_BASE_URL`: Browser-facing API path. Keep it `/api`; browser calls stay same-origin and Vercel routes them through `api-proxy/[...path].js`.
- `PUBLIC_WEBHOOK_BASE_URL`: Direct public ingestion origin used by the backend when forming hook URLs. Configure this on Render to its own public service origin.
- `VITE_PUBLIC_WEBHOOK_BASE_URL`: Browser-visible direct public webhook origin for future UI display. It must match the Render origin, not the Vercel `/api` path.
- `CLIENT_URL`: Browser origin allowed by the Express API, configured on Render.

`API_BASE_URL`, `PUBLIC_WEBHOOK_BASE_URL`, and `CLIENT_URL` have separate roles even when some values are origins on the same deployment. The actual Render hostname is deployment-specific and is intentionally not guessed or committed. Set `API_BASE_URL` in Vercel's environment settings; Vercel's static rewrite target points to the local serverless proxy, which reads that variable at runtime.

Generated public hook URLs must always use `PUBLIC_WEBHOOK_BASE_URL`; they must never point to the Vercel `/api` proxy.

## Local Development

```powershell
npm install
npm run dev
```

Frontend: `http://localhost:5173`

API: `http://localhost:5000`

Health: `http://localhost:5000/api/health`
