# HookLab Architecture

## Project Overview

HookLab is a webhook testing and inspection platform built as a JavaScript monorepo.

The architecture uses a React frontend, an Express API, and MongoDB for persistent storage. Authentication is implemented using JWT-based sessions stored in HTTP-only cookies.

The application currently supports user authentication and webhook endpoint management. Public webhook ingestion, request persistence, inspection, and replay are planned for subsequent milestones.

## Monorepo Structure

- `apps/web`: React 19, Vite, Tailwind CSS
- `apps/api`: Express 5, Mongoose, MongoDB
- `packages/shared`: Reserved for shared JavaScript modules

## Hosting and Request Routing

### API Proxy Architecture

`API_BASE_URL` is the Express upstream origin. The local Vite `/api` proxy and the Vercel `/api` rewrite target the API proxy function. That function reads `API_BASE_URL` at runtime to reach the Render backend.

The browser uses `VITE_API_BASE_URL=/api`, preserving same-origin requests.

Static Vercel rewrite destinations cannot be configured from project environment variables, so the checked-in rewrite targets the local serverless proxy instead of embedding a Render hostname.

### Environment Configuration

The following origins are deliberately kept separate:

- `API_BASE_URL`: Express API upstream origin.
- `PUBLIC_WEBHOOK_BASE_URL`: Direct public Render origin used to construct webhook URLs. It must never point to the Vercel API proxy.
- `CLIENT_URL`: Browser application origin used for CORS and strict Origin checks.
- `VITE_API_BASE_URL`: Frontend API base path, configured as `/api`.
- `VITE_PUBLIC_WEBHOOK_BASE_URL`: Public webhook origin exposed to the frontend.

For Vercel deployments:
- Configure `API_BASE_URL` to the Render API origin.
- Configure `VITE_API_BASE_URL=/api`.
- Configure `VITE_PUBLIC_WEBHOOK_BASE_URL` to the direct Render origin.

On Render:
- Configure `PUBLIC_WEBHOOK_BASE_URL` to the Render service's own public origin.
- Configure `CLIENT_URL` to the Vercel application origin.

Replace local development values with the deployment's actual hostnames. Never commit guessed hostnames, credentials, or secrets.

## Authentication

**Status: Implemented in Milestone 2.**

### Registration and Login

- Registration and login validate JSON request bodies using Zod.
- Email addresses are normalized to lowercase.
- Passwords are hashed using bcrypt before storage.
- The User model contains a unique normalized email index, timestamps, and a `passwordHash` field.
- Password hashes are excluded from default queries and public API responses.

### Session Management

- The API signs one-hour HS256 JWTs using `JWT_SECRET`.
- JWTs are stored only in HTTP-only cookies.
- Cookies use `SameSite=Lax`, are marked `Secure` in production, and are scoped to `/api`.
- The browser never stores JWTs in localStorage.
- `GET /api/auth/me` retrieves the currently authenticated user.
- Logout clears the authentication cookie.
- The frontend restores authentication state from the current-user endpoint when the application loads or refreshes.
- Protected frontend routes require an authenticated user.

### Authentication Security

- Authentication mutations require an exact allowed Origin.
- Registration and login have separate rate limits.
- Authentication middleware protects private API routes.
- The Vercel same-origin `/api` proxy forwards cookie headers.

### Session Limitations

The session is stateless. Logout clears the browser cookie, but any previously copied JWT remains valid until its one-hour expiry.

There is no refresh-token or server-side token revocation system in this milestone.

## Database Architecture

The backend uses Mongoose to interact with MongoDB.

### User Model

The User model stores:
- Name
- Normalized email address
- Bcrypt password hash
- Creation and update timestamps

The normalized email address has a unique database index to prevent duplicate accounts.

### Endpoint Model

**Status: Implemented in Milestone 3.**

The Endpoint model represents a webhook endpoint created by an authenticated user.

It stores:
- Owner reference (`ownerId`)
- Endpoint name
- Public endpoint identifier
- Active/inactive state
- Soft-deletion timestamp (`deletedAt`)
- Creation and update timestamps

### Endpoint Identifier Generation

- Endpoint identifiers are generated using cryptographically secure random bytes.
- Each identifier contains 32 random bytes and is encoded using base64url.
- Unique identifiers allow endpoints to have distinct public webhook URLs.

### Endpoint Management API

Authenticated users can:

- Create webhook endpoints.
- List their endpoints.
- Retrieve an individual endpoint.
- Rename an endpoint.
- Activate or deactivate an endpoint.
- Soft-delete an endpoint.

The endpoint management API enforces ownership isolation. Users cannot retrieve, update, or delete endpoints belonging to another user.

### Endpoint Listing and Deletion Behavior

- Endpoint listings include all non-deleted endpoints belonging to the authenticated user.
- Inactive endpoints remain visible and can be reactivated.
- Soft-deleted endpoints are excluded from normal listing and retrieval.
- Soft deletion preserves the endpoint record rather than immediately removing it from the database.

### Public Webhook URLs

Public webhook URLs are constructed using `PUBLIC_WEBHOOK_BASE_URL` and the endpoint's unique identifier.

The public webhook origin is kept separate from the application's same-origin API proxy.

Endpoint management is implemented, but the public ingestion route that receives webhook requests has not yet been implemented.

### Database Connectivity

MongoDB connection handling and health reporting are implemented.

Local and production database connectivity must be configured separately. Successful production database connectivity has not yet been verified.

## Planned Request History and Replay

**Status: Planned. Not implemented as of the end of Milestone 3.**

The following behaviors are approved design decisions for future milestones:

- Deleting a hook endpoint will soft-delete the endpoint and preserve its captured request history.
- Request records and history can be deleted independently of the endpoint.
- Clearing request history does not require deleting the endpoint.
- The MVP will not automatically expire request records. Once request capture exists, records remain until users clear history themselves and consume MongoDB storage in the meantime.
- Sensitive headers will be redacted from captured requests.
- Replay cannot reproduce the original values of redacted headers.

Request capture, persistence, history management, retention/deletion controls, and replay have not yet been implemented.

## Security Architecture

The application incorporates the following security measures:

- Helmet security headers.
- CORS allowlist derived from `CLIENT_URL` and `ALLOWED_ORIGINS`.
- Strict Origin checks for state-changing browser requests.
- Zod request validation.
- Bcrypt password hashing.
- Rate-limited registration and login.
- One-hour HS256 JWT sessions stored in HTTP-only cookies.
- `SameSite=Lax` cookie policy and `Secure` cookies in production.
- Cookie-backed current-user lookup.
- Protected backend routes and frontend application routes.
- Owner-scoped endpoint management.
- Cryptographically generated endpoint identifiers.
- No JWT storage in browser localStorage.

## Development Progress

| Milestone | Scope | Status |
|---|---|---|
| 1 | Monorepo foundation, frontend, API, deployment configuration | Complete |
| 2 | Authentication and session management | Complete |
| 3 | Webhook endpoint management | Complete |
| 4 | Webhook ingestion and request persistence | Next |
| 5 | Request history, search, filtering, and inspection | Planned |
| 6 | Request replay | Planned |
| 7 | Dashboard and analytics | Planned |
| 8 | Security hardening, comprehensive testing, documentation, and deployment | Planned |

## Current Implementation Boundary

At the end of Milestone 3, HookLab supports:

- Application foundation and API infrastructure.
- User registration, login, and session management.
- Protected application and API routes.
- Webhook endpoint creation and management.
- Endpoint activation, deactivation, and soft deletion.
- Owner-scoped endpoint access.
- Public webhook URL generation.

The following capabilities are not yet implemented:

- Public webhook request ingestion.
- Incoming request persistence.
- Request history and inspection.
- Request search and filtering.
- Request replay.
- Dashboard analytics.

These capabilities are scheduled for subsequent milestones, beginning with webhook ingestion and request persistence in Milestone 4.