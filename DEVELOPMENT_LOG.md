# Development Log

## Milestone 1: Foundation

### Implementation
- Rechecked the greenfield workspace and confirmed no existing repository files or instructions.
- Created the npm workspace monorepo structure.
- Added React, Vite, and Tailwind frontend foundation.
- Added Express ES module backend foundation.
- Added environment templates and hosting configuration.
- Added MongoDB connection handling and health endpoints.
- Preserved separate API, public webhook, and browser origins.
- Configured the Vercel `/api` proxy to forward requests to the backend.

### Issues and Resolutions
- Resolved workspace naming and Vite host argument forwarding.
- Aligned deployment configuration and proxy behavior.
- Documented endpoint retention and deletion behavior.

### Verification
- Verified lint, production build, health test, frontend, API, and Vite `/api` proxy.
- MongoDB was not listening locally, and no external database credentials were available.

## Milestone 2: Authentication

### Implementation
- Implemented email/password registration and login with normalized email addresses and bcrypt password hashing.
- Added Zod validation schemas for authentication inputs.
- Implemented JWT-based authentication using HTTP-only cookies.
- Configured one-hour HS256 JWTs.
- Added logout and `GET /api/auth/me`.
- Added authentication middleware, rate limiting, and allowed-Origin checks.
- Implemented frontend authentication state restoration using the current-user endpoint.
- Added protected application routes and login/registration flows.

### Testing and Verification
- Added login-to-cookie-to-session verification tests.
- Added frontend authentication restoration tests for page refresh.
- Updated authentication documentation.
- `npm run lint` — Passed.
- `npm run build` — Passed.
- `npm test` — Passed.
  - API: 16 tests
  - Frontend: 5 tests
  - Proxy: 2 tests
- `git diff --check` — Passed.

### Outstanding Items
- Real MongoDB connectivity remains unverified because no database instance or credentials were available.
- Two critical npm audit findings were reported during dependency installation and remain unresolved.

## Milestone 3: Webhook Endpoint Management

### Implementation
- Added the Mongoose Endpoint model with an owner reference, endpoint name, unique public identifier, active state, soft-deletion timestamp, and timestamps.
- Implemented cryptographically secure endpoint identifier generation using 32 random bytes encoded as base64url.
- Added authenticated endpoint management routes.
- Implemented endpoint creation, listing, individual retrieval, renaming, activation, deactivation, and soft deletion.
- Added owner-scoped access to ensure users can only manage their own endpoints.
- Added Zod validation for endpoint creation and updates.
- Constructed public webhook URLs using `PUBLIC_WEBHOOK_BASE_URL`.
- Updated endpoint listing behavior to include inactive endpoints while excluding soft-deleted endpoints.
- Preserved endpoint records through soft deletion rather than immediately removing them.

### Testing and Verification
- Added tests for endpoint identifier generation and model validation.
- Added API tests covering endpoint creation, listing, retrieval, renaming, activation, deactivation, soft deletion, authentication, ownership isolation, and input validation.
- Verified inactive endpoints remain visible in listings.
- Verified soft-deleted endpoints are excluded from normal listing and retrieval.
- `npm run lint` — Passed.
- `npm run build` — Passed.
- `npm test` — Passed.
  - API: 25 tests
  - Frontend: 5 tests
  - Proxy: 2 tests
- `git diff --check` — Passed.

### Implementation Boundary
Endpoint management is complete. However, public webhook ingestion and incoming request persistence have not yet been implemented. Generated public webhook URLs do not imply that incoming requests can already be received and stored.

## Milestone 5.1: Basic Request History API

### Implementation
- Added authenticated `GET /api/endpoints/:id/requests` retrieval using an endpoint's public webhook identifier.
- Enforced endpoint ownership and a generic 404 response for unknown or unauthorized endpoints.
- Added newest-first request summaries backed by `WebhookRequest.endpointRef`.
- Added basic `page` and `limit` pagination with a default page size of 20 and a maximum of 100.
- Excluded raw request bodies from history responses while retaining redacted headers.

### Testing and Verification
- Added injected-model API tests for authentication, ownership isolation, empty histories, newest-first ordering, pagination, page-size limits, invalid pagination, and raw-body exclusion.
- `npm run lint` — Passed.
- `npm run build` — Passed.
- `npm test` — Passed.
  - API: 41 tests.
  - Frontend: 5 tests.
  - Proxy: 2 tests.
- `git diff --check` — Passed.

### Implementation Boundary
- Request history supports only endpoint-scoped listing and basic pagination in this increment.
- Filtering, date ranges, individual request inspection, replay, analytics, and UI work remain out of scope.

## Outstanding Items

- Real MongoDB connectivity remains unverified because no database instance or credentials were available.
- Two critical npm audit findings were reported during dependency installation and remain unresolved.
- Production deployment and live webhook delivery have not yet been verified.

## Upcoming Milestones

- **Milestone 4:** Webhook ingestion and request persistence.
- **Milestone 5.1:** Basic request history API.
- **Milestone 5.2:** Request history search, filtering, and inspection.
- **Milestone 6:** Request replay.
- **Milestone 7:** Dashboard and analytics.
- **Milestone 8:** Security hardening, comprehensive testing, documentation, and deployment.
