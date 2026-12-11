# HookLab

HookLab is a MERN webhook debugging SaaS currently at Milestone 1.

## Milestone 1 Scope

- npm monorepo for a Vite React frontend and Express backend
- ES modules
- Tailwind CSS foundation
- Environment-driven local and production configuration
- MongoDB/Mongoose connection handling
- API health endpoints
- Vercel `/api` rewrite configuration for Render
- Secure, HTTP-only, `SameSite=Lax` auth-cookie configuration reserved for a later milestone

Authentication, hook management, ingestion, persistence, replay, and dashboard features are not implemented.

## Environment Boundaries

- `API_BASE_URL` / `VITE_API_BASE_URL`: browser-facing API base. Use `/api` on Vercel.
- `PUBLIC_WEBHOOK_BASE_URL` / `VITE_PUBLIC_WEBHOOK_BASE_URL`: direct public Render ingestion origin.
- `CLIENT_URL`: browser origin used by CORS and Origin checks.

Generated public hook URLs must always use `PUBLIC_WEBHOOK_BASE_URL`; they must never point to the Vercel `/api` proxy.

## Local Development

```powershell
npm install
npm run dev
```

Frontend: `http://localhost:5173`

API: `http://localhost:5000`

Health: `http://localhost:5000/api/health`
