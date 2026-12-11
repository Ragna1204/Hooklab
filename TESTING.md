# Testing

## Milestone 1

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
