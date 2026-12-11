
# HookLab Architecture

## Project Overview

HookLab is a webhook testing and inspection platform built as a JavaScript monorepo.

The architecture uses a React frontend, an Express API, and MongoDB for persistent storage. Authentication is implemented using JWT-based sessions stored in HTTP-only cookies.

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

<text>**Status: Implemented in Milestone 2.**</text>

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

### Database Connectivity

MongoDB connection handling and health reporting are implemented.

Local and production database connectivity must be configured separately. Successful production database connectivity has not yet been verified.

## Planned Request History and Replay

<text>**Status: Planned. Not implemented as of the end of Milestone 2.**</text>

The following behaviors are approved design decisions for future milestones:

- Deleting a hook endpoint will soft-delete the endpoint and preserve its captured request history.
- Request records and history can be deleted independently of the endpoint.
- Clearing request history does not require deleting the endpoint.
- The MVP will not automatically expire request records. Once request capture exists, records remain until users clear history themselves and consume MongoDB storage in the meantime.
- Sensitive headers will be redacted from captured requests.
- Replay cannot reproduce the original values of redacted headers.

Request capture, retention/deletion controls, and replay have not yet been implemented.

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
- No JWT storage in browser localStorage.

## Development Progress

| Milestone | Scope | Status |
|---|---|---|
| 1 | Monorepo foundation, frontend, API, deployment configuration | Complete |
| 2 | Authentication and session management | Complete |
| 3 | Webhook endpoint management | Planned |
| 4 | Webhook ingestion and request persistence | Planned |
| 5 | Request history, search, filtering, and inspection | Planned |
| 6 | Request replay | Planned |
| 7 | Dashboard and analytics | Planned |
| 8 | Security hardening, comprehensive testing, documentation, and deployment | Planned |

## Current Implementation Boundary

At the end of Milestone 2, HookLab supports its application foundation and user authentication.

Webhook endpoint CRUD, public webhook ingestion, request persistence, request inspection, replay, and analytics are future milestones and should not be considered implemented.