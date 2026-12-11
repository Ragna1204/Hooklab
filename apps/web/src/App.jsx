import { useEffect, useState } from 'react'
import { apiBaseUrl, publicWebhookBaseUrl } from './config'

function App() {
  const [health, setHealth] = useState(null)
  const [database, setDatabase] = useState(null)

  useEffect(() => {
    fetch(`${apiBaseUrl}/health`)
      .then((response) => response.json())
      .then(setHealth)
      .catch(() => setHealth({ status: 'unavailable' }))

    fetch(`${apiBaseUrl}/health/database`)
      .then((response) => response.json())
      .then(setDatabase)
      .catch(() => setDatabase({ status: 'unavailable' }))
  }, [])

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100">
      <section className="mx-auto flex min-h-screen max-w-5xl flex-col justify-center px-6 py-16">
        <p className="mb-3 text-sm font-semibold uppercase tracking-[0.28em] text-violet-400">
          HookLab
        </p>
        <h1 className="text-4xl font-bold tracking-tight sm:text-6xl">
          Webhook debugging foundation
        </h1>
        <p className="mt-5 max-w-2xl text-lg leading-8 text-slate-400">
          Milestone 1 establishes the MERN workspace, environment boundaries,
          API health surface, and MongoDB readiness.
        </p>

        <div className="mt-10 grid gap-4 sm:grid-cols-2">
          <article className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
            <p className="text-sm text-slate-400">API health</p>
            <p className="mt-2 text-xl font-semibold">
              {health?.status || 'Checking'}
            </p>
            {health?.timestamp && (
              <p className="mt-2 text-xs text-slate-500">{health.timestamp}</p>
            )}
          </article>

          <article className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
            <p className="text-sm text-slate-400">Database</p>
            <p className="mt-2 text-xl font-semibold">
              {database?.status || 'Checking'}
            </p>
          </article>
        </div>

        <div className="mt-6 grid gap-4 text-sm sm:grid-cols-2">
          <div className="rounded-xl border border-slate-800 p-4">
            <p className="text-slate-500">Browser API base</p>
            <code className="mt-1 block break-all text-violet-300">{apiBaseUrl}</code>
          </div>
          <div className="rounded-xl border border-slate-800 p-4">
            <p className="text-slate-500">Public webhook base</p>
            <code className="mt-1 block break-all text-violet-300">
              {publicWebhookBaseUrl}
            </code>
          </div>
        </div>
      </section>
    </main>
  )
}

export default App
