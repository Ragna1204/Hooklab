# HookLab

**Capture. Inspect. Debug.**

HookLab is a webhook debugging and inspection platform built with the MERN stack. It allows developers to create webhook endpoints, receive HTTP requests, persist incoming payloads, and inspect request details through a centralized dashboard.

Designed to make webhook development easier, HookLab provides visibility into incoming requests without requiring developers to build temporary logging infrastructure or manually inspect server logs.

---

## Features

### Authentication and account management
- Email and password registration and login.
- Bcrypt password hashing.
- JWT-based authentication using HTTP-only cookies.
- Protected frontend routes and authenticated API endpoints.
- Session restoration after refreshing the application.
- Registration and login rate limiting.

### Webhook endpoint management
- Create and manage multiple webhook endpoints.
- Generate unique, cryptographically secure public endpoint identifiers.
- Rename, activate, and deactivate endpoints.
- Soft-delete endpoints.
- Enforce endpoint ownership between authenticated users.
- Copy public webhook URLs directly from the dashboard.

### Webhook ingestion
- Receive incoming HTTP requests through public webhook URLs.
- Support arbitrary HTTP methods and content types.
- Preserve raw request payloads.
- Handle JSON, plain text, form data, XML, binary, and empty request bodies.
- Persist captured requests in MongoDB.
- Redact sensitive headers before storing request information.
- Apply request body-size limits and reject unsupported compressed payloads.

### Request history and inspection
- Browse captured requests for individual endpoints.
- View request methods, URLs, timestamps, headers, and payload metadata.
- Filter request history by HTTP method.
- Filter request history by date range through the API.
- Navigate request history using pagination.
- Inspect individual requests, including their original payloads.
- Preserve binary request bodies using Base64 encoding.

---

## Application Screenshots

### Dashboard
![HookLab Dashboard](docs/screenshots/Dashboard.png)

### Request Inspector
![Request Inspector](docs/screenshots/request-inspector.png)

### Request Details
![Request Details](docs/screenshots/request-details.png)

### Request Method Filters
![Request Method Filters](docs/screenshots/request-method-filters.png)

### Request History Pagination
![Request History Pagination](docs/screenshots/pagination.png)

---

## Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React 19, Vite |
| Styling | Tailwind CSS |
| Backend | Node.js, Express 5 |
| Database | MongoDB, Mongoose |
| Authentication | JWT, bcryptjs, HTTP-only cookies |
| Validation | Zod |
| Testing | Node.js Test Runner, Vitest |
| Development | npm workspaces, Git, GitHub |

---

## Architecture

HookLab uses an npm-workspaces monorepo containing separate frontend and backend applications.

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
├── .env.example
├── ARCHITECTURE.md
├── DEVELOPMENT_LOG.md
├── TESTING.md
├── package.json
└── package-lock.json
```

### Request lifecycle

1. A developer creates a webhook endpoint through the React dashboard.
2. HookLab generates a unique public endpoint identifier.
3. An external service sends an HTTP request to the endpoint's public URL.
4. Express validates the endpoint and processes the incoming request using route-scoped raw-body handling.
5. Request metadata, redacted headers, and the original payload are persisted in MongoDB.
6. The authenticated user opens the corresponding endpoint's request history.
7. The API retrieves request summaries and supports filtering and pagination.
8. The user selects an individual request to inspect its complete stored details.

### Design considerations

- Public webhook ingestion is separated from authenticated dashboard APIs.
- Raw-body handling preserves payload bytes instead of relying exclusively on JSON parsing.
- Endpoint ownership is enforced on private API operations.
- Request summaries exclude raw payloads; payloads are retrieved separately when inspecting an individual request.
- Sensitive headers are redacted before persistence.
- Endpoint identifiers use 32 cryptographically secure random bytes encoded as Base64URL.

---

## Getting Started

### Prerequisites

- Node.js 22 or later
- npm
- MongoDB running locally or an accessible MongoDB instance

### Installation

Clone the repository and install dependencies:

```bash
git clone https://github.com/Ragna1204/Hooklab.git
cd Hooklab
npm install
```

### Environment Configuration

HookLab includes three environment templates:

- `.env.example` — shared/local development configuration.
- `apps/api/.env.example` — backend configuration.
- `apps/web/.env.example` — frontend configuration.

Copy the templates:

**PowerShell**
```powershell
Copy-Item .env.example .env
Copy-Item apps/api/.env.example apps/api/.env
Copy-Item apps/web/.env.example apps/web/.env
```

**macOS / Linux**
```bash
cp .env.example .env
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env
```

Set `MONGODB_URI` to your MongoDB connection string and replace `JWT_SECRET` with a strong, randomly generated secret. For production, configure the appropriate frontend and backend origins, cookie settings, and public webhook URL.

The local defaults assume:
- API: `http://localhost:5000`
- Frontend: `http://localhost:5173`
- MongoDB: `mongodb://127.0.0.1:27017/hooklab`

### Run the Application

Start both applications from the repository root:

```bash
npm run dev
```

Or start them separately:

```bash
npm run dev:api
npm run dev:web
```

Open `http://localhost:5173` in your browser.

### Development Checks

```bash
npm run lint
npm test
npm run build
```

---

## API Reference

### Authentication

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/auth/register` | Register an account |
| POST | `/api/auth/login` | Authenticate a user |
| POST | `/api/auth/logout` | End the browser session |
| GET | `/api/auth/me` | Retrieve the current user |

### Endpoint management

These routes require authentication.

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/endpoints` | Create an endpoint |
| GET | `/api/endpoints` | List user endpoints |
| GET | `/api/endpoints/:id` | Retrieve an endpoint |
| PATCH | `/api/endpoints/:id` | Update endpoint details or status |
| DELETE | `/api/endpoints/:id` | Soft-delete an endpoint |

### Webhook ingestion

| Method | Endpoint | Description |
|---|---|---|
| ANY | `/api/hooks/:endpointId` | Receive an incoming webhook request |

The public ingestion route accepts supported HTTP methods and persists captured request information.

### Request history and inspection

These routes require authentication.

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/endpoints/:id/requests` | Retrieve request history |
| GET | `/api/endpoints/:id/requests/:requestId` | Inspect an individual request |

Request history supports the following query parameters:

| Parameter | Description |
|---|---|
| `page` | Requested page number |
| `limit` | Number of results per page |
| `method` | Filter by HTTP method |
| `from` | Inclusive start date |
| `to` | Inclusive end date |

Pagination defaults to 20 records per page and is capped at 100.

---

## Testing

HookLab includes automated tests for API behavior, frontend authentication flows, and API proxy functionality.

Run the complete test suite:

```bash
npm test
```

Run lint checks:

```bash
npm run lint
```

Build the frontend:

```bash
npm run build
```

For detailed test scenarios and verification results, see [TESTING.md](TESTING.md).

---

## Security Considerations

- Passwords are hashed using bcrypt.
- JWTs are stored in HTTP-only cookies rather than localStorage.
- Authentication cookies use `SameSite=Lax` and `Secure` in production.
- Authentication mutations enforce allowed-Origin validation.
- Registration and login are rate-limited.
- Request payloads are subject to configurable size limits.
- Sensitive request headers are redacted before persistence.
- Private endpoint operations enforce ownership checks.
- Public endpoint identifiers are generated using cryptographically secure random bytes.

### Known limitations

- Sessions are stateless; clearing the browser cookie does not revoke a previously copied JWT before its expiry.
- Redacted header values cannot be recovered for replay.
- Production deployment and live production webhook delivery have not yet been verified.
- Request replay, analytics, and automated request retention are not currently implemented.

---

## AI-Assisted Development

AI tools were used as development support for technical planning, architecture discussions, implementation reasoning, debugging, and documentation.

Implementation decisions and code changes were reviewed and verified through development checks, automated tests, and manual application testing.

The required Code0 extension was attempted, but it could not be integrated into the development workflow. No implementation work is attributed to Code0.

---

## Documentation

- [Architecture](ARCHITECTURE.md)
- [Development Log](DEVELOPMENT_LOG.md)
- [Testing](TESTING.md)

---

## Author

**Samarth Sharma**

Computer Engineering | Manipal University Jaipur

[GitHub](https://github.com/Ragna1204)

---

*HookLab — A practical exploration of webhook infrastructure, backend engineering, request processing, and full-stack application development.*
