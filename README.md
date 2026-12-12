# HookLab

HookLab is a webhook testing and inspection platform built using the MERN stack. It provides a foundation for creating and managing webhook endpoints, capturing incoming HTTP requests, and inspecting request data.

**Current progress:** Milestones 1, 2, and 3 — Foundation, Authentication, and Webhook Endpoint Management — are complete.

## Project Status

| Milestone | Description | Status |
|---|---|---|
| 1 | Monorepo foundation and deployment configuration | Complete |
| 2 | User authentication and session management | Complete |
| 3 | Webhook endpoint management | Complete |
| 4 | Webhook ingestion and request persistence | Next |
| 5 | Request history and inspection | Planned |
| 6 | Request replay | Planned |
| 7 | Dashboard and analytics | Planned |
| 8 | Security hardening and deployment | Planned |

## Implemented Features

### Foundation
- npm workspace monorepo.
- React 19 and Vite frontend.
- Express 5 backend using ES modules.
- Tailwind CSS foundation.
- MongoDB and Mongoose connection handling.
- API health endpoints.
- Environment-driven local and production configuration.
- Vercel `/api` proxy configuration for the Render backend.

### Authentication
- User registration and login using email and password.
- Email normalization and duplicate account prevention.
- Bcrypt password hashing.
- Zod request validation.
- JWT-based authentication using HTTP-only cookies.
- One-hour HS256 JWT sessions.
- Logout and current-user retrieval.
- Protected frontend routes.
- Authentication state restoration after page refresh.
- Registration and login rate limiting.
- Allowed-Origin validation for authentication mutations.

### Webhook Endpoint Management
- Create and manage webhook endpoints.
- Generate unique endpoint identifiers using 32 cryptographically secure random bytes encoded as base64url.
- List and retrieve endpoints belonging to the authenticated user.
- Rename endpoints.
- Activate and deactivate endpoints.
- Soft-delete endpoints.
- Include inactive endpoints in listings so they can be reactivated.
- Exclude soft-deleted endpoints from normal listing and retrieval.
- Enforce owner-scoped endpoint access.
- Generate public webhook URLs using `PUBLIC_WEBHOOK_BASE_URL`.

**Note:** Endpoint management is implemented, but the public ingestion route that receives incoming webhook requests is not yet implemented.

## Authentication API

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/auth/register` | Register a new account |
| POST | `/api/auth/login` | Authenticate and create a session |
| POST | `/api/auth/logout` | Clear the authentication cookie |
| GET | `/api/auth/me` | Retrieve the currently authenticated user |

Registration and login validate request bodies and return public user information without exposing password hashes.

Requests without a valid session receive an unauthorized response from protected routes.

## Endpoint Management API

All endpoint management routes require authentication.

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/endpoints` | Create a webhook endpoint |
| GET | `/api/endpoints` | List the authenticated user's endpoints |
| GET | `/api/endpoints/:id` | Retrieve an individual endpoint |
| PATCH | `/api/endpoints/:id` | Update endpoint details or active status |
| DELETE | `/api/endpoints/:id` | Soft-delete an endpoint |

Endpoint operations are restricted to their authenticated owner.

Inactive endpoints remain visible in listings. Soft-deleted endpoints are excluded from normal listing and retrieval.

The public webhook URLs are generated using the configured `PUBLIC_WEBHOOK_BASE_URL`. Actual request ingestion is planned for Milestone 4.

## Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React 19, Vite, Tailwind CSS |
| Backend | Node.js, Express 5 |
| Database | MongoDB, Mongoose |
| Authentication | JWT, bcryptjs, HTTP-only cookies |
| Validation | Zod |
| Development | npm workspaces, Git, GitHub |
| Hosting | Vercel, Render |

## Project Structure

```text
HookLab/
├── apps/
│   ├── api/
│   │   └── src/
│   │       ├── config/
│   │       ├── middleware/
│   │       ├── models/
│   │       ├── routes/
│   │       └── validation/
│   └── web/
│       └── src/
├── packages/
│   └── shared/
├── .env.example
├── ARCHITECTURE.md
├── DEVELOPMENT_LOG.md
├── TESTING.md
├── package.json
└── package-lock.json
```

## Local Development Setup

### Prerequisites

- Node.js
- npm
- MongoDB instance (local or MongoDB Atlas)

### 1. Clone the repository

```bash
git clone https://github.com/Ragna1204/Hooklab.git
cd Hooklab
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment variables

Copy `apps/api/.env.example` to `apps/api/.env`.

Set `JWT_SECRET` to a random secret of at least 32 bytes.

Generate one using:

```bash
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Set `MONGODB_URI` to a reachable MongoDB instance before registering users.

Never commit `.env` files or use example placeholder values as production secrets.

### 4. Start the application

```bash
npm run dev
```

Default local development URLs:

| Service | URL |
|---|---|
| Frontend | http://localhost:5173 |
| API | http://localhost:5000 |
| API health | http://localhost:5000/api/health |

## Environment Configuration

HookLab separates browser-facing and backend origins to support same-origin API requests while keeping public webhook URLs independent.

| Variable | Purpose |
|---|---|
| `API_BASE_URL` | Express API upstream origin used by the API proxy |
| `VITE_API_BASE_URL` | Browser-facing API path, configured as `/api` |
| `PUBLIC_WEBHOOK_BASE_URL` | Direct public backend origin used to construct webhook URLs |
| `VITE_PUBLIC_WEBHOOK_BASE_URL` | Public webhook origin exposed to the frontend |
| `CLIENT_URL` | Browser application origin used for CORS and Origin validation |
| `MONGODB_URI` | MongoDB connection string |
| `JWT_SECRET` | Secret used to sign JWTs |

### Deployment Routing

- The browser sends API requests to `/api`.
- Vite proxies `/api` during local development.
- Vercel routes `/api` through its serverless proxy function.
- The proxy uses `API_BASE_URL` to reach the Render backend.
- Public webhook URLs use `PUBLIC_WEBHOOK_BASE_URL` directly, not the Vercel API proxy.

Actual deployment hostnames and credentials must be configured in the respective hosting environments. They should not be guessed or committed.

## Security

- Passwords are hashed using bcrypt.
- JWTs are stored in HTTP-only cookies, never localStorage.
- Cookies use `SameSite=Lax` and `Secure` in production.
- Authentication mutations require an allowed Origin.
- Registration and login are rate limited.
- Request validation uses Zod.
- Helmet security headers and CORS allowlisting are configured.
- Endpoint management enforces authenticated ownership.
- Endpoint identifiers are generated using cryptographically secure random bytes.

The current session implementation is stateless. Logging out clears the browser cookie, but a copied JWT remains valid until its one-hour expiry.

## Testing and Verification

Milestones 1–3 have been verified with:

npm run lint — Passed.

npm run build — Passed.

npm test — Passed.

API: 25 tests.

Frontend: 5 tests.

Proxy: 2 tests.

git diff --check — Passed.

Total: 32 tests passing.

Two critical npm audit findings were reported during dependency installation and remain unresolved.

MongoDB connection handling is implemented, but real external database connectivity has not yet been verified. Production deployment and live webhook delivery have also not yet been verified.

See TESTING.md for additional testing details.

Planned Features

The following functionality is not yet implemented:

Public HTTP webhook ingestion.

Incoming request persistence.

Request history and inspection.

Request search and filtering.

Request replay.

Dashboard and analytics.

Request retention and deletion controls.

Planned Request Retention

Once request capture is implemented, captured request records will remain stored until users explicitly clear their history. The MVP will not automatically expire request records.

Deleting a webhook endpoint will soft-delete it while preserving its historical request logs. Request history will be independently manageable.

Sensitive headers will be redacted before persistence. Consequently, replay cannot reproduce the original values of redacted headers.

Documentation

Architecture

Development Log

Testing