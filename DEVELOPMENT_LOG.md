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
Endpoint management is complete. Public webhook ingestion and incoming request persistence were implemented in Milestone 4.

## Milestone 4: Webhook Ingestion and Request Persistence

### Implementation
- Added a public webhook ingestion route at `/api/hooks/:endpointId`.
- Implemented support for arbitrary HTTP methods and content types.
- Added route-scoped raw-body parsing to preserve incoming request payloads without global JSON parsing interference.
- Preserved raw request bytes, including JSON, plain text, invalid JSON, form data, XML, binary, and empty payloads.
- Added public endpoint identifier validation and active endpoint checks.
- Ensured malformed, unknown, inactive, and deleted endpoints return a consistent 404 response.
- Added persistent webhook request storage using the WebhookRequest Mongoose model.
- Stored request metadata including method, original URL, query parameters, redacted headers, raw body, body byte length, content type, and receipt timestamp.
- Implemented case-insensitive redaction of sensitive headers.
- Added a configurable webhook body-size limit using `WEBHOOK_BODY_LIMIT`.
- Rejected compressed payloads safely.
- Ensured webhook requests are persisted before returning the successful acknowledgement.

### Testing and Verification
- Added model tests for webhook request validation, binary body storage, byte-length consistency, and history indexing.
- Added ingestion tests covering arbitrary methods and content types, raw-body preservation, sensitive header redaction, endpoint validation, body-size limits, compressed payload rejection, and persistence failures.
- Verified failed persistence does not produce a successful webhook acknowledgement.
- `npm run lint` — Passed.
- `npm run build` — Passed.
- `npm test` — Passed.
  - API: 35 tests
  - Frontend: 5 tests
  - Proxy: 2 tests
- `git diff --check` — Passed.

### Implementation Boundary
Public webhook ingestion and request persistence are complete. Authenticated request history and inspection are handled separately in Milestone 5.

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
  - API: 41 tests
  - Frontend: 5 tests
  - Proxy: 2 tests
- `git diff --check` — Passed.

## Milestone 5.2: Request Filtering and Individual Inspection

### Implementation
- Extended authenticated request history with HTTP method filtering.
- Added case-insensitive HTTP method normalization and support for valid custom HTTP methods.
- Added inclusive `from` and `to` date filtering against request creation timestamps.
- Added validation for invalid methods, dates, and date ranges.
- Preserved newest-first ordering and existing pagination when filters are applied.
- Added authenticated individual request inspection through `GET /api/endpoints/:id/requests/:requestId`.
- Enforced endpoint ownership and request-to-endpoint association during inspection.
- Returned request metadata and raw request bodies encoded as Base64 with an explicit encoding indicator.
- Preserved binary payloads without unsafe UTF-8 conversion.
- Maintained redacted headers and consistent generic 404 responses for unavailable or unauthorized resources.

### Testing and Verification
- Added tests for method normalization, custom HTTP methods, inclusive date filtering, invalid filters, combined filtering and pagination.
- Added individual request inspection tests covering authentication, ownership, request lookup, raw-body inclusion, binary Base64 encoding, and sensitive header redaction.
- Verified unknown, unauthorized, and cross-endpoint request inspection attempts return consistent generic 404 responses.
- `npm run lint` — Passed.
- `npm run build` — Passed.
- `npm test` — Passed.
  - API: 48 tests
  - Frontend: 5 tests
  - Proxy: 2 tests
  - Total: 55 tests
- `git diff --check` — Passed.

## Outstanding Items

- Real MongoDB connectivity remains unverified because no database instance or credentials were available.
- Two critical npm audit findings were reported during dependency installation and remain unresolved.
- Production deployment and live webhook delivery have not yet been verified.

## Upcoming Milestones

- **Milestone 6:** Request replay.
- **Milestone 7:** Dashboard and analytics.
- **Milestone 8:** Security hardening, comprehensive testing, documentation, and deployment.
