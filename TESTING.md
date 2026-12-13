# Testing

## Milestone 1: Foundation

### Automated

- `npm run lint`: Passed for API and web workspaces.
- `npm run build`: Passed. Vite generated the production bundle.
- `npm test`: Passed. 3 tests passed: API health and Vercel proxy forwarding/configuration.

### Runtime

- API health: Passed at `http://127.0.0.1:5000/api/health`.
- Vite proxy: Passed at `http://127.0.0.1:5174/api/health` using the updated `API_BASE_URL` Vite configuration.
- Frontend: Passed at `http://127.0.0.1:5173/` with HTTP 200.
- Database health endpoint: Returned `disconnected` with ready state `0`.
- MongoDB listener: No listener was available at `127.0.0.1:27017`.
- Docker: Docker CLI was not available in the environment.

No external `MONGODB_URI` credentials were available, so external database connectivity could not be tested.

## Milestone 2: Authentication

### Automated

- Added API tests for registration, login, logout, and current-user retrieval.
- Verified email normalization and duplicate registration handling.
- Verified bcrypt password hashing and password hash exclusion from public responses.
- Verified invalid credentials return a generic authentication error.
- Verified authentication cookie behavior and session restoration.
- Verified protected routes reject unauthenticated requests.
- Verified allowed-Origin checks and login rate limiting.
- Added frontend tests for protected routes, authentication restoration, registration, login, and logout.

### Verification

- `npm run lint`: Passed.
- `npm run build`: Passed.
- `npm test`: Passed.
  - API: 16 tests.
  - Frontend: 5 tests.
  - Proxy: 2 tests.
- `git diff --check`: Passed.

## Milestone 3: Webhook Endpoint Management

### Automated

- Added Endpoint model tests covering required fields, owner association, initial active state, and unique 32-byte base64url identifiers.
- Added API tests covering:
  - Endpoint creation and public URL generation.
  - Endpoint listing and individual retrieval.
  - Endpoint renaming.
  - Activation and deactivation.
  - Soft deletion.
  - Authentication requirements.
  - Ownership isolation between users.
  - Input validation.
- Verified inactive endpoints remain visible in endpoint listings.
- Verified soft-deleted endpoints are excluded from normal listing and retrieval.
- Verified users cannot access or modify endpoints belonging to other users.

### Verification

- `npm run lint`: Passed.
- `npm run build`: Passed.
- `npm test`: Passed.
  - API: 25 tests.
  - Frontend: 5 tests.
  - Proxy: 2 tests.
- `git diff --check`: Passed.

## Milestone 4: Webhook Ingestion and Request Persistence

### Automated

- Added WebhookRequest model tests covering required capture fields, binary body storage, body byte-length validation, and endpoint history indexing.
- Added webhook ingestion API tests covering:
  - Arbitrary HTTP methods and content types.
  - JSON, plain text, invalid JSON, binary, and empty payloads.
  - Non-POST webhook requests.
  - Raw-body preservation.
  - Sensitive header redaction.
  - Malformed, unknown, inactive, and deleted endpoint handling.
  - Webhook-specific body-size limits.
  - Compressed payload rejection.
  - Persistence failures.
- Verified that webhook requests are not acknowledged successfully when persistence fails.

### Verification

- `npm run lint`: Passed.
- `npm run build`: Passed.
- `npm test`: Passed.
  - API: 35 tests.
  - Frontend: 5 tests.
  - Proxy: 2 tests.
- `git diff --check`: Passed.

## Milestone 5.1: Basic Request History API

### Automated

- Added API tests for authenticated endpoint-scoped request history retrieval.
- Verified generic 404 responses for unknown and unauthorized endpoints.
- Verified empty histories, newest-first ordering, pagination metadata, page-size capping, and invalid pagination handling.
- Verified request summaries retain redacted headers and never return raw bodies.

### Verification

- `npm run lint`: Passed.
- `npm run build`: Passed.
- `npm test`: Passed.
  - API: 41 tests.
  - Frontend: 5 tests.
  - Proxy: 2 tests.
- `git diff --check`: Passed.

## Milestone 5.2: Request Filtering and Individual Inspection

### Automated

- Added API tests for case-insensitive HTTP method filtering and normalization.
- Verified valid custom HTTP methods are accepted.
- Added tests for inclusive date-range filtering and invalid date validation.
- Verified invalid HTTP methods and reversed date ranges return validation errors.
- Verified filtering works together with existing pagination.
- Added authenticated individual request inspection tests.
- Verified request inspection returns stored request metadata and raw request bodies encoded as Base64.
- Verified binary payloads are preserved through Base64 encoding.
- Verified sensitive headers remain redacted.
- Verified unknown requests, cross-endpoint requests, and unauthorized endpoint access return consistent generic 404 responses.
- Verified unauthenticated request inspection is rejected.

### Verification

- `npm run lint`: Passed.
- `npm run build`: Passed.
- `npm test`: Passed.
  - API: 48 tests.
  - Frontend: 5 tests.
  - Proxy: 2 tests.
- `git diff --check`: Passed.

## Latest Verification Summary

The latest full verification after Milestone 5.2 reported:

| Check | Result |
|---|---|
| API lint | Passed |
| Frontend lint | Passed |
| Production build | Passed |
| API tests | 48 passed |
| Frontend tests | 5 passed |
| Proxy tests | 2 passed |
| `git diff --check` | Passed |

**Total automated tests: 55 passed, 0 failed.**

## Outstanding Verification

The following items remain unverified:

- Real MongoDB connectivity, because no local database instance or external database credentials were available.
- Production deployment and live service connectivity.
- Live webhook delivery and production database persistence have not yet been verified.

Two critical npm audit findings were reported during dependency installation and remain unresolved.

## Future Testing Scope

Upcoming milestones will introduce additional tests for:

- Request replay behavior.
- Dashboard analytics.
- Security hardening.
- Production deployment and live webhook delivery.

These tests will be added as their corresponding functionality is implemented.