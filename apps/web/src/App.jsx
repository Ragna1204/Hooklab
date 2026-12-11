import { BrowserRouter, Link, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { AuthForm } from './auth/AuthForm'
import { AuthProvider } from './auth/AuthContext'
import { useAuth } from './auth/useAuth'

function ProtectedRoute({ children }) {
  const { user, loading, loadError } = useAuth()
  const location = useLocation()

  if (loading) {
    return (
      <main className="grid min-h-screen place-items-center bg-slate-950 text-slate-300">
        <p role="status">Checking your session…</p>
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

function AuthenticatedHome() {
  const { user, logout } = useAuth()

  async function handleLogout() {
    await logout()
  }

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100">
      <header className="flex items-center justify-between border-b border-slate-800 px-6 py-4">
        <Link className="font-semibold tracking-wide text-violet-300" to="/app">
          HookLab
        </Link>
        <button
          className="rounded-lg border border-slate-700 px-3 py-2 text-sm text-slate-200 hover:border-violet-400"
          onClick={handleLogout}
          type="button"
        >
          Sign out
        </button>
      </header>
      <section className="mx-auto max-w-5xl px-6 py-16">
        <p className="text-sm font-semibold uppercase tracking-[0.25em] text-violet-400">
          Account
        </p>
        <h1 className="mt-3 text-4xl font-bold">Welcome, {user.name}</h1>
        <p className="mt-3 text-slate-400">{user.email}</p>
        <p className="mt-8 rounded-xl border border-slate-800 bg-slate-900/60 p-5 text-slate-300">
          Your account is authenticated. Hook management and webhook capture
          are planned for later milestones.
        </p>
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
