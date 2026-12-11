import { apiBaseUrl } from './config'

export class ApiError extends Error {
  constructor(message, status, code) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
  }
}

export async function apiRequest(path, { method, body } = {}) {
  const response = await fetch(`${apiBaseUrl}${path}`, {
    method: method || (body === undefined ? 'GET' : 'POST'),
    credentials: 'include',
    headers:
      body === undefined ? undefined : { 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  })

  const payload = response.status === 204 ? null : await response.json()
  if (!response.ok) {
    throw new ApiError(
      payload?.error?.message || 'The request could not be completed',
      response.status,
      payload?.error?.code,
    )
  }
  return payload
}
