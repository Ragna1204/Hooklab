
import { useCallback, useEffect, useState } from 'react'
import {
  BrowserRouter,
  Link,
  Navigate,
  Route,
  Routes,
  useLocation,
} from 'react-router-dom'
import { AuthForm } from './auth/AuthForm'
import { AuthProvider } from './auth/AuthContext'
import { useAuth } from './auth/useAuth'
import { apiRequest } from './api'

function ProtectedRoute({ children }) {
  const { user, loading, loadError } = useAuth()
  const location = useLocation()

  if (loading) {
    return (
      <main className="grid min-h-screen place-items-center bg-slate-950 text-slate-300">
        <p role="status">Checking your session...</p>
      </main>
    )
  }

  if (loadError) {
    return (
      <main className="grid min-h-screen place-items-center bg-slate-950 px-4 text-slate-100">
        <p role="alert">Could not check your session: {loadError}</p>
      </main>
    )
  }

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location }} />
  }

  return children
}

function decodeRequestBody(rawBody) {
  if (!rawBody?.data) return ''

  try {
    const binary = atob(rawBody.data)
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0))
    return new TextDecoder().decode(bytes)
  } catch {
    return '[Unable to decode request body]'
  }
}

function AuthenticatedHome() {
  const { user, logout } = useAuth()

  const [endpoints, setEndpoints] = useState([])
  const [name, setName] = useState('')
  const [loading, setLoading] = useState(true)
  const [creating, setCreating] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [selectedEndpoint, setSelectedEndpoint] = useState(null)
  const [requests, setRequests] = useState([])
  const [selectedRequest, setSelectedRequest] = useState(null)
  const [historyLoading, setHistoryLoading] = useState(false)
  const [detailLoading, setDetailLoading] = useState(false)
  const [pagination, setPagination] = useState(null)
  const [methodFilter, setMethodFilter] = useState('')

  const loadEndpoints = useCallback(async () => {
    setError('')
    try {
      const result = await apiRequest('/endpoints')
      setEndpoints(
        Array.isArray(result?.endpoints) ? result.endpoints : [],
      )
    } catch (err) {
      setError(err.message || 'Could not load endpoints')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    let cancelled = false

    apiRequest('/endpoints')
      .then((result) => {
        if (cancelled) return
        setEndpoints(
          Array.isArray(result?.endpoints) ? result.endpoints : [],
        )
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err.message || 'Could not load endpoints')
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [])

async function handleViewRequests(
  endpoint,
  page = 1,
  method = methodFilter,
) {
  setSelectedEndpoint(endpoint)
  setSelectedRequest(null)
  setRequests([])
  setPagination(null)
  setHistoryLoading(true)
  setError('')
  setMethodFilter(method)

  try {
    const params = new URLSearchParams({
      page: String(page),
      limit: '20',
    })

    if (method) {
      params.set('method', method)
    }

    const result = await apiRequest(
      `/endpoints/${endpoint.endpointId}/requests?${params.toString()}`,
    )

    setRequests(result.requests || [])
    setPagination(result.pagination || null)
  } catch (err) {
    setError(err.message || 'Could not load request history')
  } finally {
    setHistoryLoading(false)
  }
}

async function handleViewRequest(request) {
  if (!selectedEndpoint) return

  setSelectedRequest(null)
  setDetailLoading(true)
  setError('')

  try {
    const result = await apiRequest(
      `/endpoints/${selectedEndpoint.endpointId}/requests/${request.id}`,
    )

    setSelectedRequest(result.request)
  } catch (err) {
    setError(err.message || 'Could not load request details')
  } finally {
    setDetailLoading(false)
  }
}

  async function handleCreate(event) {
    event.preventDefault()
    setError('')
    setSuccess('')

    if (!name.trim()) {
      setError('Please enter an endpoint name.')
      return
    }

    setCreating(true)
    try {
      const result = await apiRequest('/endpoints', {
        method: 'POST',
        body: { name: name.trim() },
      })

      setEndpoints((current) => [result.endpoint, ...current])
      setName('')
      setSuccess('Webhook endpoint created successfully.')
    } catch (err) {
      setError(err.message || 'Could not create endpoint')
    } finally {
      setCreating(false)
    }
  }

  async function handleToggle(endpoint) {
    setError('')
    setSuccess('')

    try {
      const result = await apiRequest(`/endpoints/${endpoint.id}`, {
        method: 'PATCH',
        body: { active: !endpoint.active },
      })

      setEndpoints((current) =>
        current.map((item) =>
          item.id === endpoint.id ? result.endpoint : item,
        ),
      )
      setSuccess(
        `Endpoint ${result.endpoint.active ? 'activated' : 'deactivated'}.`,
      )
    } catch (err) {
      setError(err.message || 'Could not update endpoint')
    }
  }

  async function handleDelete(endpoint) {
    const confirmed = window.confirm(
      `Delete "${endpoint.name}"? This will deactivate the endpoint and remove it from your dashboard.`,
    )

    if (!confirmed) return

    setError('')
    setSuccess('')

    try {
      await apiRequest(`/endpoints/${endpoint.id}`, {
        method: 'DELETE',
      })

      setEndpoints((current) =>
        current.filter((item) => item.id !== endpoint.id),
      )
      setSuccess('Endpoint deleted successfully.')
    } catch (err) {
      setError(err.message || 'Could not delete endpoint')
    }
  }

  async function handleCopy(url) {
    try {
      await navigator.clipboard.writeText(url)
      setSuccess('Webhook URL copied to clipboard.')
      setError('')
    } catch {
      setError('Could not copy URL. Please copy it manually.')
    }
  }

  async function handleLogout() {
    try {
      await logout()
    } catch (err) {
      setError(err.message || 'Could not sign out')
    }
  }

  const activeCount = endpoints.filter((endpoint) => endpoint.active).length

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100">
      <header className="border-b border-slate-800">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <Link
            className="text-xl font-bold tracking-wide text-violet-300"
            to="/app"
          >
            HookLab<span className="text-slate-500">.</span>
          </Link>

          <div className="flex items-center gap-4">
            <span className="hidden text-sm text-slate-400 sm:block">
              {user.email}
            </span>
            <button
              className="rounded-lg border border-slate-700 px-4 py-2 text-sm hover:border-violet-400"
              onClick={handleLogout}
              type="button"
            >
              Sign out
            </button>
          </div>
        </div>
      </header>

      <section className="mx-auto max-w-6xl px-6 py-12">
        <div className="mb-10">
          <p className="text-sm font-semibold uppercase tracking-[0.25em] text-violet-400">
            Webhook workspace
          </p>
          <h1 className="mt-3 text-3xl font-bold sm:text-4xl">
            Welcome, {user.name}
          </h1>
          <p className="mt-3 text-slate-400">
            Create endpoints and inspect incoming webhook requests.
          </p>
        </div>

        {error && (
          <div
            className="mb-5 rounded-lg border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300"
            role="alert"
          >
            {error}
          </div>
        )}

        {success && (
          <div
            className="mb-5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-300"
            role="status"
          >
            {success}
          </div>
        )}

        <div className="mb-8 grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-6">
            <p className="text-sm text-slate-400">Total endpoints</p>
            <p className="mt-2 text-3xl font-bold">{endpoints.length}</p>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-6">
            <p className="text-sm text-slate-400">Active endpoints</p>
            <p className="mt-2 text-3xl font-bold text-emerald-400">
              {activeCount}
            </p>
          </div>
        </div>

        <section className="mb-8 rounded-xl border border-slate-800 bg-slate-900/60 p-6">
          <h2 className="text-lg font-semibold">Create an endpoint</h2>
          <p className="mt-1 text-sm text-slate-400">
            Generate a unique URL to receive webhook requests.
          </p>

          <form
            className="mt-5 flex flex-col gap-3 sm:flex-row"
            onSubmit={handleCreate}
          >
            <input
              className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-950 px-4 py-3 text-sm outline-none placeholder:text-slate-600 focus:border-violet-500"
              type="text"
              placeholder="e.g. GitHub notifications"
              maxLength={100}
              value={name}
              onChange={(event) => setName(event.target.value)}
              required
            />

            <button
              className="rounded-lg bg-violet-600 px-6 py-3 text-sm font-semibold hover:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-50"
              disabled={creating || !name.trim()}
              type="submit"
            >
              {creating ? 'Creating...' : '+ Create endpoint'}
            </button>
          </form>
        </section>

        <section>
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-xl font-semibold">Your endpoints</h2>
              <p className="mt-1 text-sm text-slate-400">
                Manage your webhook destinations.
              </p>
            </div>

            <button
              className="rounded-lg border border-slate-700 px-3 py-2 text-sm hover:border-violet-400"
              onClick={loadEndpoints}
              type="button"
            >
              Refresh
            </button>
          </div>

          {loading ? (
            <p className="rounded-xl border border-slate-800 p-8 text-center text-slate-400">
              Loading endpoints...
            </p>
          ) : endpoints.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-700 p-12 text-center">
              <div className="text-4xl text-violet-400">⌁</div>
              <h3 className="mt-4 font-semibold">No endpoints yet</h3>
              <p className="mt-2 text-sm text-slate-400">
                Create your first endpoint to start capturing webhooks.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {endpoints.map((endpoint) => (
                <article
                  className="rounded-xl border border-slate-800 bg-slate-900/60 p-5"
                  key={endpoint.id}
                >
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-3">
                        <h3 className="font-semibold">{endpoint.name}</h3>
                        <span
                          className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                            endpoint.active
                              ? 'bg-emerald-500/10 text-emerald-400'
                              : 'bg-slate-700/60 text-slate-400'
                          }`}
                        >
                          {endpoint.active ? 'Active' : 'Inactive'}
                        </span>
                      </div>

                      <p className="mt-2 break-all font-mono text-xs text-slate-400">
                        {endpoint.webhookUrl}
                      </p>

                      <p className="mt-2 text-xs text-slate-500">
                        Created {new Date(endpoint.createdAt).toLocaleString()}
                      </p>
                    </div>

                    <div className="flex shrink-0 flex-wrap gap-2">
                      <button
                        className="rounded-lg bg-violet-600 px-3 py-2 text-xs font-medium hover:bg-violet-500"
                        onClick={() => handleCopy(endpoint.webhookUrl)}
                        type="button"
                      >
                        Copy URL
                      </button>

                      <button
                        className="rounded-lg border border-violet-500/40 px-3 py-2 text-xs text-violet-300 hover:bg-violet-500/10"
                        onClick={() => handleViewRequests(endpoint)}
                        type="button"
                      >
                        View Requests
                      </button>

                      <button
                        className="rounded-lg border border-slate-700 px-3 py-2 text-xs hover:border-violet-400"
                        onClick={() => handleToggle(endpoint)}
                        type="button"
                      >
                        {endpoint.active ? 'Deactivate' : 'Activate'}
                      </button>

                      <button
                        className="rounded-lg border border-red-500/30 px-3 py-2 text-xs text-red-400 hover:bg-red-500/10"
                        onClick={() => handleDelete(endpoint)}
                        type="button"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
                {selectedEndpoint && (
          <section className="mt-8 rounded-xl border border-slate-800 bg-slate-900/60 p-6">
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-widest text-violet-400">
                  Request Inspector
                </p>
                <h2 className="mt-2 text-xl font-semibold">
                  {selectedEndpoint.name}
                </h2>
                <p className="mt-1 text-sm text-slate-400">
                  {pagination?.total ?? requests.length} captured requests
                </p>
              </div>

              <button
                className="rounded-lg border border-slate-700 px-3 py-2 text-sm hover:border-violet-400"
                onClick={() => handleViewRequests(selectedEndpoint)}
                type="button"
              >
                Refresh History
              </button>
            </div>

            <div className="mb-5 flex flex-wrap items-center gap-3">
              <label htmlFor="method-filter" className="text-sm text-slate-400">
                Filter by method:
              </label>

              <select
                id="method-filter"
                value={methodFilter}
                onChange={(event) =>
                  handleViewRequests(selectedEndpoint, 1, event.target.value)
                }
                className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-200 outline-none focus:border-violet-500"
              >
                <option value="">All methods</option>
                <option value="GET">GET</option>
                <option value="POST">POST</option>
                <option value="PUT">PUT</option>
                <option value="PATCH">PATCH</option>
                <option value="DELETE">DELETE</option>
              </select>
            </div>

            {historyLoading ? (
              <p className="py-8 text-center text-slate-400">
                Loading requests...
              </p>
            ) : requests.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-700 p-8 text-center">
                <p className="font-medium">No requests captured yet</p>
                <p className="mt-2 text-sm text-slate-400">
                  Send a webhook to this endpoint to see it here.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {requests.map((request) => (
                  <button
                    key={request.id}
                    className={`w-full rounded-lg border p-4 text-left transition ${
                      selectedRequest?.id === request.id
                        ? 'border-violet-500 bg-violet-500/10'
                        : 'border-slate-800 bg-slate-950 hover:border-slate-600'
                    }`}
                    onClick={() => handleViewRequest(request)}
                    type="button"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <span className="rounded bg-emerald-500/10 px-2 py-1 font-mono text-xs font-bold text-emerald-400">
                          {request.method}
                        </span>
                        <span className="text-sm text-slate-200">
                          {request.originalUrl}
                        </span>
                      </div>

                      <span className="text-xs text-slate-500">
                        {new Date(
                          request.receivedAt || request.createdAt,
                        ).toLocaleString()}
                      </span>
                    </div>

                    <p className="mt-2 text-xs text-slate-500">
                      {request.bodyByteLength} bytes · {request.contentType || 'Unknown content type'}
                    </p>
                  </button>
                ))}
              </div>
            )}

            {pagination && pagination.totalPages > 1 && (
              <div className="mt-5 flex items-center justify-between">
                <button
                  className="rounded-lg border border-slate-700 px-4 py-2 text-sm hover:border-violet-400 disabled:cursor-not-allowed disabled:opacity-40"
                  disabled={pagination.page <= 1 || historyLoading}
                  onClick={() =>
                    handleViewRequests(
                      selectedEndpoint,
                      pagination.page - 1,
                      methodFilter,
                    )
                  }
                  type="button"
                >
                  Previous
                </button>

                <span className="text-sm text-slate-400">
                  Page {pagination.page} of {pagination.totalPages}
                </span>

                <button
                  className="rounded-lg border border-slate-700 px-4 py-2 text-sm hover:border-violet-400 disabled:cursor-not-allowed disabled:opacity-40"
                  disabled={
                    pagination.page >= pagination.totalPages || historyLoading
                  }
                  onClick={() =>
                    handleViewRequests(
                      selectedEndpoint,
                      pagination.page + 1,
                      methodFilter,
                    )
                  }
                  type="button"
                >
                  Next
                </button>
              </div>
            )}

            {detailLoading && (
              <p className="mt-6 text-sm text-violet-300">
                Loading request details...
              </p>
            )}

            {selectedRequest && (
              <div className="mt-8 border-t border-slate-800 pt-6">
                <h3 className="text-lg font-semibold">Request Details</h3>

                <div className="mt-4">
                  <h4 className="mb-2 text-sm font-medium text-slate-300">
                    Headers
                  </h4>
                  <pre className="overflow-x-auto rounded-lg bg-slate-950 p-4 text-xs text-emerald-300">
                    {JSON.stringify(selectedRequest.redactedHeaders, null, 2)}
                  </pre>
                </div>

                <div className="mt-5">
                  <h4 className="mb-2 text-sm font-medium text-slate-300">
                    Request Body
                  </h4>
                  <pre className="max-h-96 overflow-auto whitespace-pre-wrap break-words rounded-lg bg-slate-950 p-4 text-xs text-violet-300">
                    {decodeRequestBody(selectedRequest.rawBody) || '(Empty body)'}
                  </pre>
                </div>

                <div className="mt-4 text-xs text-slate-500">
                  Request ID: {selectedRequest.id}
                </div>
              </div>
            )}
          </section>
        )}
      </section>
    </main>
  )
}

function AuthRoutes() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/app" replace />} />
      <Route path="/login" element={<AuthForm mode="login" />} />
      <Route path="/register" element={<AuthForm mode="register" />} />
      <Route
        path="/app"
        element={
          <ProtectedRoute>
            <AuthenticatedHome />
          </ProtectedRoute>
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AuthRoutes />
      </AuthProvider>
    </BrowserRouter>
  )
}
