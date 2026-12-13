# HookLab — Development Log

This document records the development of HookLab, from the initial monorepo setup to the implementation of webhook capture and request inspection.

The project was developed incrementally, with each major feature accompanied by implementation checks, automated tests, and manual verification.

---

## Milestone 1 — Project Foundation

The first stage focused on establishing a maintainable development environment and separating the frontend from the backend.

### What was built

- Set up an npm workspaces monorepo.
- Created the React 19 and Vite frontend.
- Set up the Express 5 backend using ES modules.
- Integrated Tailwind CSS.
- Added MongoDB connection handling through Mongoose.
- Implemented API health endpoints.
- Added environment configuration templates.
- Configured the Vite API proxy and deployment routing.
- Kept browser, API, and public webhook origins separate.

### Challenges and decisions

One early challenge was getting the workspace scripts and development servers working together.

The Vite proxy configuration also needed to be aligned with the backend's actual address. Keeping the API and public webhook origins separate was an important architectural decision, particularly for the later webhook ingestion functionality.

### Verification

- API health endpoint checked.
- Frontend and backend development servers started successfully.
- Vite API proxy forwarding verified.
- Initial lint, build, and automated tests passed.

---

## Milestone 2 — Authentication and Session Management

With the application foundation in place, development moved to user authentication and protected application access.

### What was built

- Email and password registration.
- Login with normalized email addresses.
- Password hashing using bcrypt.
- Zod validation for authentication requests.
- One-hour HS256 JWT authentication.
- HTTP-only authentication cookies.
- Logout and current-user retrieval through `GET /api/auth/me`.
- Authentication middleware for protected API routes.
- Protected frontend routes.
- Authentication restoration after page refresh.
- Registration and login rate limiting.
- Allowed-Origin validation for authentication mutations.

### Engineering decisions

JWTs were stored in HTTP-only cookies rather than browser localStorage.

This keeps authentication tokens inaccessible to ordinary frontend JavaScript.

The session was kept stateless to avoid introducing a separate session-storage system for the initial implementation.

### Testing and verification

Tests were added for registration, login, logout, current-user retrieval, cookie behavior, invalid credentials, protected routes, and frontend authentication restoration.

Recorded results:

- API: 16 tests passed.
- Frontend: 5 tests passed.
- Proxy: 2 tests passed.
- Lint: Passed.
- Production build: Passed.

### Remaining limitation

Because sessions are stateless, clearing the browser cookie does not revoke a previously copied JWT. It remains valid until its expiry.

---

## Milestone 3 — Webhook Endpoint Management

The next stage introduced the core resource that HookLab is built around: the webhook endpoint.

### What was built

- Created the Mongoose Endpoint model.
- Associated every endpoint with its authenticated owner.
- Generated unique public endpoint identifiers using 32 cryptographically secure random bytes encoded as Base64URL.
- Implemented endpoint creation and listing.
- Added individual endpoint retrieval.
- Implemented endpoint renaming.
- Added activation and deactivation.
- Implemented soft deletion.
- Generated public webhook URLs using `PUBLIC_WEBHOOK_BASE_URL`.

### Engineering decisions

Endpoint identifiers were designed to be difficult to guess, using cryptographically secure random bytes rather than sequential IDs.

Endpoint ownership was enforced at the API level so that users could only manage their own endpoints.

Soft deletion was chosen instead of immediately removing endpoint records. This also provides a foundation for preserving historical request information.

Inactive endpoints remain visible so that users can reactivate them.

### Testing and verification

Tests covered:

- Endpoint model validation.
- Identifier generation.
- Endpoint creation and retrieval.
- Renaming and status changes.
- Soft deletion.
- Authentication requirements.
- Ownership isolation.
- Input validation.

Recorded results:

- API: 25 tests passed.
- Frontend: 5 tests passed.
- Proxy: 2 tests passed.
- Lint: Passed.
- Production build: Passed.

---

## Milestone 4 — Webhook Ingestion and Request Persistence

This was a major step in turning HookLab from an endpoint-management application into a functional webhook inspection platform.

### What was built

- Added the public ingestion route:

  `POST /api/hooks/:endpointId` and other supported HTTP methods.

- Mounted webhook ingestion before the general JSON body parser.
- Introduced route-scoped raw-body handling.
- Added endpoint identifier validation.
- Rejected requests targeting malformed, unknown, inactive, or deleted endpoints.
- Created the WebhookRequest Mongoose model.
- Persisted incoming request information in MongoDB.
- Captured request method, URL, query parameters, headers, body, content type, body size, and receipt timestamp.
- Added sensitive-header redaction.
- Introduced the configurable `WEBHOOK_BODY_LIMIT`.
- Added handling for unsupported compressed payloads.

### An important implementation decision: preserving raw request bodies

Webhook payloads are not always JSON.

External services may send plain text, XML, form data, binary content, or even malformed JSON.

Using only a general JSON parser would make it difficult to preserve the original request.

For this reason, ingestion uses route-scoped raw-body processing. The original bytes are stored instead of relying on parsed JSON as the source of truth.

### Persistence and error handling

A successful webhook acknowledgement is returned only after the request has been persisted.

If database persistence fails, HookLab does not report the request as successfully captured.

This prevents external services from receiving a misleading success response when the request was not stored.

### Testing and verification

Tests covered multiple HTTP methods, content types, binary payloads, raw-body preservation, header redaction, invalid endpoints, body-size limits, compressed payload rejection, and persistence failures.

Recorded results:

- API: 35 tests passed.
- Frontend: 5 tests passed.
- Proxy: 2 tests passed.
- Lint: Passed.
- Production build: Passed.

---

## Milestone 5.1 — Request History API

Capturing requests was only part of the problem. Users also needed a way to retrieve and browse what had been received.

### What was built

Added authenticated endpoint-scoped request history retrieval:

`GET /api/endpoints/:id/requests`

The API supports:

- Newest-first request ordering.
- Pagination using `page` and `limit`.
- A default page size of 20.
- A maximum page size of 100.
- Endpoint ownership validation.
- Pagination metadata.

### Engineering decision: summaries before full payloads

Request history can contain large payloads.

Returning every complete request body when loading a history page would create unnecessary data transfer.

Instead, the history API returns request summaries with metadata and redacted headers. The complete body is retrieved separately when an individual request is inspected.

### Testing and verification

Tests covered authentication, ownership isolation, empty histories, ordering, pagination, page-size limits, invalid pagination, and raw-body exclusion from summaries.

Recorded results:

- API: 41 tests passed.
- Frontend: 5 tests passed.
- Proxy: 2 tests passed.
- Lint: Passed.
- Production build: Passed.

---

## Milestone 5.2 — Filtering and Individual Request Inspection

The next stage made request history more useful from both the API and dashboard.

### What was built

- HTTP method filtering.
- Case-insensitive method normalization.
- Support for valid custom HTTP methods.
- Inclusive `from` and `to` date filtering through the API.
- Validation for invalid methods and dates.
- Filtering combined with pagination.
- Individual request inspection through:

  `GET /api/endpoints/:id/requests/:requestId`

- Base64 encoding of stored request bodies in individual request responses.
- Preservation of binary request payloads.
- Continued sensitive-header redaction.

The API verifies that an inspected request belongs to the requested endpoint and that the authenticated user owns that endpoint.

### Frontend request inspector

The React dashboard was extended to include:

- Request history for individual endpoints.
- HTTP method and URL information.
- Request timestamps.
- Body size and content type.
- Method filtering.
- Refresh functionality.
- Pagination controls.
- Individual request details.
- Header inspection.
- Decoded request body display.

The frontend also handles Base64 decoding before displaying request bodies.

### Testing and verification

Automated tests cover method normalization, custom methods, date filtering, invalid filters, combined filtering and pagination, request inspection, binary body encoding, authentication, ownership, and sensitive-header redaction.

Recorded results:

- API: 48 tests passed.
- Frontend: 5 tests passed.
- Proxy: 2 tests passed.
- Total: 55 automated tests passed.
- Lint: Passed.
- Production build: Passed.

---

## Manual Integration Testing

After implementing the request inspector, the complete webhook workflow was tested through the running application.

### Webhook capture test

A test webhook request was sent to a generated public endpoint.

The dashboard successfully displayed the captured request, including its method, timestamp, headers, and payload.

### Pagination test

To verify pagination with more than one page of data, 25 additional HTTP POST requests were sent using PowerShell.

Each request contained a unique request number and a test event identifier.

All 25 requests completed successfully.

The Request Inspector was refreshed and the following behavior was observed:

- Page 1 displayed 20 requests.
- Page 2 displayed the remaining 5 requests.
- Next-page navigation worked.
- Previous-page navigation worked.

This provided a manual end-to-end check of webhook ingestion, persistence, request retrieval, and pagination.

### Database connectivity

MongoDB Atlas connectivity was subsequently verified during development. The running application reported a connected database, and captured requests could be retrieved through the dashboard.

Production deployment and live production webhook delivery have not yet been verified.

---

## Current Project State

The following functionality has been implemented:

- [x] Monorepo foundation.
- [x] User authentication and session management.
- [x] Webhook endpoint creation and management.
- [x] Endpoint activation and deactivation.
- [x] Webhook ingestion.
- [x] MongoDB request persistence.
- [x] Sensitive header redaction.
- [x] Request history retrieval.
- [x] HTTP method and date filtering at the API level.
- [x] Request pagination.
- [x] Individual request inspection.
- [x] Raw request body preservation and decoding.
- [x] Frontend request inspector.

### Remaining work

- Request replay.
- Dashboard analytics.
- Request retention and independent history deletion controls.
- Additional security hardening.
- Production deployment and live-service verification.

---

## Known Limitations and Follow-up Work

- JWT sessions are stateless and do not support immediate server-side token revocation.
- Redacted header values cannot be recovered.
- Request replay has not been implemented.
- Automated request expiration and retention policies have not been implemented.
- Production deployment and live webhook delivery remain unverified.
- Previously reported critical npm audit findings require a fresh audit and resolution.

---

## Development Notes

HookLab was developed incrementally, with an emphasis on keeping the implementation testable and separating responsibilities between the frontend, API, and database.

Particular attention was given to raw request-body preservation, endpoint ownership, persistence failure handling, sensitive-header redaction, and separating request summaries from full request inspection.

AI tools were used as development support for technical reasoning, planning, debugging, and documentation. Implementation decisions and changes were independently checked through code review, automated tests, and manual verification. The required Code0 extension could not be integrated into the development workflow.