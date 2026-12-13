# HookLab — System Architecture

## 1. Project Overview

HookLab is a webhook testing and inspection platform built as a JavaScript monorepo using the MERN stack.

The application enables developers to create webhook endpoints, receive incoming HTTP requests, persist request data, and inspect captured payloads through a centralized dashboard.

The system consists of three primary components:

- **Frontend:** React application for authentication, endpoint management, and request inspection.
- **Backend:** Express API responsible for authentication, endpoint management, webhook ingestion, and request history.
- **Database:** MongoDB for persistent storage of users, endpoints, and captured webhook requests.

Authentication uses JWT-based sessions stored in HTTP-only cookies.

## 2. Monorepo Structure

HookLab uses npm workspaces to organize its frontend and backend applications.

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
│   │
│   └── web/
│       └── src/
│
├── packages/
│   └── shared/
│
├── ARCHITECTURE.md
├── DEVELOPMENT_LOG.md
├── TESTING.md
├── package.json
└── package-lock.json
```

### Component responsibilities

| Component | Responsibility |
|---|---|
| `apps/web` | React frontend, authentication flows, endpoint dashboard, request inspector |
| `apps/api` | Express server, API routes, middleware, validation, business logic |
| `packages/shared` | Reserved for future shared modules |

## 3. High-Level Architecture

```mermaid
flowchart TD
    U[Developer / Browser]
    E[External Webhook Sender]
    W[React Frontend]
    P[API Proxy]
    A[Express Backend]
    AU[Authentication Middleware]
    HI[Webhook Ingestion Route]
    EH[Endpoint Management]
    RH[Request History API]
    DB[(MongoDB)]

    U --> W
    W --> P
    P --> A

    A --> AU
    AU --> EH
    AU --> RH

    E --> HI
    HI --> DB
    EH --> DB
    RH --> DB
```

The application separates authenticated dashboard operations from public webhook ingestion.

- Dashboard operations require an authenticated user.
- External services can send requests to public webhook URLs without requiring a HookLab user session.
- Both workflows interact with MongoDB through the backend.

## 4. Authentication Architecture

### Registration and Login

Registration and login use email and password authentication.

The authentication workflow includes:

1. Validate incoming request data using Zod.
2. Normalize email addresses to lowercase.
3. Check for existing accounts.
4. Hash passwords using bcrypt before storing them.
5. Authenticate users by comparing submitted credentials against stored password hashes.
6. Issue a signed JWT after successful authentication.

The User model includes a unique normalized email index to prevent duplicate accounts.

Password hashes are excluded from normal public responses and default queries.

### Session Management

HookLab uses stateless JWT authentication.

- JWTs are signed using HS256.
- Tokens have a one-hour expiry.
- Tokens are stored in HTTP-only cookies.
- Cookies use `SameSite=Lax`.
- Cookies are marked `Secure` in production.
- Cookies are scoped to `/api`.
- JWTs are never stored in browser localStorage.

The frontend retrieves the current authenticated user through:

`GET /api/auth/me`

The application restores authentication state when loaded or refreshed.

Logout clears the authentication cookie.

### Authentication Security

- Registration and login have separate rate limits.
- Authentication mutations enforce allowed-Origin validation.
- Private API routes use authentication middleware.
- Protected frontend routes require an authenticated user.
- CORS is configured using `CLIENT_URL` and `ALLOWED_ORIGINS`.

### Session Limitations

The session implementation is stateless.

Clearing the browser cookie does not revoke an already copied JWT. Such a token remains valid until its one-hour expiry.

There is currently no refresh-token or server-side token revocation mechanism.

## 5. Database Architecture

MongoDB is accessed through Mongoose models.

The primary data entities are:

- User
- Endpoint
- WebhookRequest

### User Model

Stores account information:

- Name
- Normalized email address
- Bcrypt password hash
- Creation and update timestamps

A unique index on normalized email prevents duplicate accounts.

### Endpoint Model

Represents a webhook endpoint belonging to an authenticated user.

The model stores:

- Owner reference (`ownerId`)
- Endpoint name
- Public endpoint identifier
- Active/inactive state
- Soft-deletion timestamp (`deletedAt`)
- Creation and update timestamps

### Endpoint Identifier Generation

Each public endpoint identifier is generated using:

- 32 cryptographically secure random bytes.
- Base64URL encoding.

This produces a unique identifier suitable for inclusion in a public webhook URL.

### Endpoint Management

Authenticated users can:

- Create endpoints.
- List their endpoints.
- Retrieve individual endpoints.
- Rename endpoints.
- Activate and deactivate endpoints.
- Soft-delete endpoints.

All private endpoint operations enforce ownership isolation.

Endpoint listing includes inactive endpoints but excludes soft-deleted endpoints.

Soft deletion preserves the endpoint record instead of immediately removing it from MongoDB.

## 6. Webhook Ingestion Architecture

Webhook ingestion is implemented through a public route:

`/api/hooks/:endpointId`

This route is intentionally mounted before the general JSON API body parser.

### Request Processing Lifecycle

1. An external service sends an HTTP request to a generated webhook URL.
2. Express receives the request through the public ingestion route.
3. The endpoint identifier is validated.
4. The corresponding endpoint is retrieved and checked for active status.
5. Incoming request bytes are captured using route-scoped raw-body handling.
6. Request metadata is extracted.
7. Sensitive headers are redacted.
8. The request is persisted using the WebhookRequest model.
9. A successful acknowledgement is returned only after persistence succeeds.

### Supported Payload Types

The ingestion pipeline supports different content types and preserves the original request bytes.

Examples include:

- JSON
- Plain text
- Form data
- XML
- Binary payloads
- Empty request bodies

It also supports arbitrary HTTP methods rather than restricting webhook ingestion to POST requests.

### Request Metadata

Captured information includes:

- HTTP method
- Original URL
- Query parameters
- Request headers after sensitive-value redaction
- Raw request body
- Body byte length
- Content type
- Request receipt timestamp

### Ingestion Validation and Failure Handling

- Malformed endpoint identifiers are rejected.
- Unknown endpoints return a generic not-found response.
- Inactive endpoints cannot receive webhook requests.
- Soft-deleted endpoints cannot receive webhook requests.
- Request body size is limited through `WEBHOOK_BODY_LIMIT`.
- Unsupported compressed payloads are rejected.
- Database persistence failures do not produce successful webhook acknowledgements.

## 7. Request History and Inspection

Request history is accessed through authenticated, endpoint-scoped API routes.

### Request History Endpoint

`GET /api/endpoints/:id/requests`

The endpoint retrieves captured requests associated with a particular webhook endpoint.

Features include:

- Newest-first ordering.
- Pagination.
- HTTP method filtering.
- Start and end date filtering.
- Pagination metadata.
- Endpoint ownership validation.

### Pagination

Pagination uses two query parameters:

- `page`: Requested page number.
- `limit`: Number of records per page.

Defaults:

- Page: 1
- Page size: 20
- Maximum page size: 100

Filtering is applied before pagination so that page counts correspond to the filtered result set.

### Request Summary and Detail Separation

Request history responses contain summaries rather than complete raw payloads.

Summaries include:

- Request identifier
- HTTP method
- Original URL
- Query parameters
- Redacted headers
- Body byte length
- Content type
- Receipt timestamp

Raw request bodies are retrieved separately through:

`GET /api/endpoints/:id/requests/:requestId`

The detail endpoint returns the request metadata along with the stored body encoded as Base64.

This approach avoids transferring every captured payload when users browse request history.

### Binary Payload Preservation

Raw request bodies are stored as binary data.

When an individual request is inspected, the body is encoded as Base64 for transport through JSON.

The frontend decodes the Base64 representation and uses UTF-8 decoding for display where applicable.

This preserves the original bytes at the API boundary, including for binary payloads.

### Authorization and Data Isolation

Request history and individual request inspection enforce endpoint ownership.

The API also verifies that an inspected request belongs to the requested endpoint.

Unknown, unauthorized, and cross-endpoint resource access use consistent generic not-found responses.

## 8. Security Architecture

HookLab incorporates multiple security controls across its authentication, endpoint management, and ingestion workflows.

| Area | Security measure |
|---|---|
| Password storage | Bcrypt hashing |
| Authentication | One-hour HS256 JWT |
| Token storage | HTTP-only cookies |
| Cookie policy | SameSite=Lax, Secure in production |
| Request validation | Zod schemas |
| Authentication abuse | Login and registration rate limiting |
| Browser origins | CORS allowlist and Origin validation |
| API protection | Authentication middleware |
| Resource isolation | Owner-scoped endpoint access |
| Endpoint identifiers | Cryptographically secure random bytes |
| Payload processing | Configurable body-size limits |
| Header storage | Sensitive header redaction |

### Sensitive Header Redaction

Sensitive headers are redacted before request persistence.

This prevents stored request history from exposing values such as authorization credentials and other configured sensitive headers.

Redacted values cannot be recovered from the stored request.

## 9. API Proxy and Hosting Architecture

HookLab separates the browser-facing API path from the actual backend origin.

The frontend uses:

`VITE_API_BASE_URL=/api`

During local development, Vite proxies API requests to the Express backend.

The deployment configuration uses a Vercel `/api` proxy function, which reads `API_BASE_URL` to reach the backend.

### Environment Variables

| Variable | Purpose |
|---|---|
| `API_BASE_URL` | Express API upstream origin |
| `VITE_API_BASE_URL` | Browser-facing API path |
| `PUBLIC_WEBHOOK_BASE_URL` | Public backend origin used to generate webhook URLs |
| `VITE_PUBLIC_WEBHOOK_BASE_URL` | Public webhook origin exposed to the frontend |
| `CLIENT_URL` | Frontend origin used for CORS and Origin checks |
| `ALLOWED_ORIGINS` | Additional allowed browser origins |
| `MONGODB_URI` | MongoDB connection string |
| `JWT_SECRET` | JWT signing secret |
| `WEBHOOK_BODY_LIMIT` | Maximum accepted webhook request body size |

### Origin Separation

Three origins have different responsibilities:

- The browser-facing application origin.
- The authenticated API proxy origin.
- The public webhook ingestion origin.

The public webhook origin must point directly to the backend rather than the frontend API proxy.

Deployment hostnames and credentials must be configured in their respective hosting environments. They must not be committed to the repository.

## 10. Current Implementation Boundaries

### Implemented

- User registration and authentication.
- JWT session management.
- Protected frontend and backend routes.
- Webhook endpoint creation and management.
- Endpoint activation, deactivation, and soft deletion.
- Public webhook ingestion.
- Request persistence in MongoDB.
- Sensitive header redaction.
- Request history retrieval.
- Pagination and request filtering.
- Individual request inspection.
- Raw request body preservation and Base64 transport.

### Not Currently Implemented

- Request replay.
- Dashboard analytics.
- Automated request expiration and retention policies.
- Independent request-history deletion controls.
- Server-side JWT revocation.
- Verified production deployment and live production webhook delivery.

## 11. Engineering Decisions and Trade-offs

### Raw-Body Processing

A route-scoped raw-body parser is used for webhook ingestion instead of relying on the application's general JSON parser.

This preserves incoming bytes and supports payloads that are not valid JSON.

### Separate Request Summary and Detail APIs

Request summaries exclude raw payloads, reducing unnecessary data transfer when browsing history.

Complete payloads are fetched only when an individual request is inspected.

### Soft Deletion

Webhook endpoints are soft-deleted rather than immediately removed.

This preserves endpoint records and avoids destructive deletion as the default management behavior.

### Stateless Authentication

JWT cookies simplify session handling without maintaining server-side session records.

The trade-off is that copied tokens cannot be revoked immediately through the current logout implementation.

### Header Redaction

Sensitive headers are redacted before persistence.

This improves the safety of stored request data but means the original values cannot be reproduced for future request replay.

---

## 12. Related Documentation

- [README](README.md)
- [Development Log](DEVELOPMENT_LOG.md)
- [Testing and Verification](TESTING.md)
