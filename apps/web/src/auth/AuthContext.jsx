import { useEffect, useMemo, useState } from 'react'
import { apiRequest } from '../api'
import { AuthContext } from './context'

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')

  useEffect(() => {
    let active = true

    apiRequest('/auth/me')
      .then(({ user: currentUser }) => {
        if (active) setUser(currentUser)
      })
      .catch((error) => {
        if (active && error.status !== 401) {
          setLoadError(error.message)
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  const value = useMemo(
    () => ({
      user,
      loading,
      loadError,
      async login(credentials) {
        const result = await apiRequest('/auth/login', {
          method: 'POST',
          body: credentials,
        })
        setLoadError('')
        setUser(result.user)
      },
      async register(details) {
        const result = await apiRequest('/auth/register', {
          method: 'POST',
          body: details,
        })
        setLoadError('')
        setUser(result.user)
      },
      async logout() {
        await apiRequest('/auth/logout', { method: 'POST', body: {} })
        setUser(null)
      },
    }),
    [user, loading, loadError],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
