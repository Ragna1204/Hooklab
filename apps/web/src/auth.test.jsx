
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'

const existingUser = {
  id: 'user-1',
  name: 'Ada',
  email: 'ada@example.com',
}

function jsonResponse(status, payload) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => payload,
  }
}

function unauthenticatedResponse() {
  return jsonResponse(401, {
    error: { code: 'UNAUTHENTICATED', message: 'Authentication required' },
  })
}

function endpointsResponse() {
  return jsonResponse(200, { endpoints: [] })
}

describe('authentication routes', () => {
  beforeEach(() => {
    window.history.replaceState({}, '', '/login')
    vi.stubGlobal('fetch', vi.fn())
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('redirects protected pages to login when there is no session', async () => {
    fetch.mockResolvedValue(unauthenticatedResponse())
    window.history.replaceState({}, '', '/app')

    render(<App />)

    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeVisible()
  })

  it('restores an existing cookie session after loading the protected page', async () => {
    fetch
      .mockResolvedValueOnce(jsonResponse(200, { user: existingUser }))
      .mockResolvedValueOnce(endpointsResponse())

    window.history.replaceState({}, '', '/app')

    render(<App />)

    expect(
      await screen.findByRole('heading', { name: 'Welcome, Ada' }),
    ).toBeVisible()

    expect(fetch).toHaveBeenCalledWith(
      '/api/auth/me',
      expect.objectContaining({ credentials: 'include' }),
    )

    expect(window.localStorage.length).toBe(0)
  })

  it('shows an error for invalid login credentials', async () => {
    fetch
      .mockResolvedValueOnce(unauthenticatedResponse())
      .mockResolvedValueOnce(
        jsonResponse(401, {
          error: {
            code: 'INVALID_CREDENTIALS',
            message: 'Invalid email or password',
          },
        }),
      )

    const user = userEvent.setup()

    render(<App />)

    await user.type(await screen.findByLabelText('Email'), 'ada@example.com')
    await user.type(screen.getByLabelText('Password'), 'incorrect-password')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Invalid email or password',
    )
  })

  it('registers a user and opens the protected app', async () => {
    fetch
      .mockResolvedValueOnce(unauthenticatedResponse())
      .mockResolvedValueOnce(jsonResponse(201, { user: existingUser }))
      .mockResolvedValueOnce(endpointsResponse())

    const user = userEvent.setup()

    render(<App />)

    await user.click(
      await screen.findByRole('link', { name: 'Create an account' }),
    )

    await user.type(screen.getByLabelText('Name'), 'Ada')
    await user.type(screen.getByLabelText('Email'), 'ada@example.com')
    await user.type(screen.getByLabelText('Password'), 'a-secure-password')
    await user.click(screen.getByRole('button', { name: 'Create account' }))

    expect(
      await screen.findByRole('heading', { name: 'Welcome, Ada' }),
    ).toBeVisible()

    expect(fetch).toHaveBeenCalledWith(
      '/api/auth/register',
      expect.objectContaining({
        method: 'POST',
        credentials: 'include',
        body: JSON.stringify({
          name: 'Ada',
          email: 'ada@example.com',
          password: 'a-secure-password',
        }),
      }),
    )
  })

  it('logs in, keeps credentials in cookies, and signs out', async () => {
    fetch
      .mockResolvedValueOnce(unauthenticatedResponse())
      .mockResolvedValueOnce(jsonResponse(200, { user: existingUser }))
      .mockResolvedValueOnce(endpointsResponse())
      .mockResolvedValueOnce(jsonResponse(200, { success: true }))
      .mockResolvedValueOnce(unauthenticatedResponse())

    const user = userEvent.setup()

    render(<App />)

    await user.type(await screen.findByLabelText('Email'), 'ada@example.com')
    await user.type(screen.getByLabelText('Password'), 'a-secure-password')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))

    expect(
      await screen.findByRole('heading', { name: 'Welcome, Ada' }),
    ).toBeVisible()

    const loginCall = fetch.mock.calls[1]

    expect(loginCall[0]).toBe('/api/auth/login')
    expect(loginCall[1].credentials).toBe('include')
    expect(window.localStorage.length).toBe(0)

    await user.click(screen.getByRole('button', { name: 'Sign out' }))

    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeVisible()

    await waitFor(() => {
      expect(fetch.mock.calls[3][0]).toBe('/api/auth/logout')
    })
  })
})
