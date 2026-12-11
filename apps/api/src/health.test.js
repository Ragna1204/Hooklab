import test from 'node:test'
import assert from 'node:assert/strict'
import { createApp } from './app.js'

test('GET /api/health returns an OK response', async () => {
  const app = createApp()
  const server = app.listen(0)

  try {
    const address = server.address()
    const response = await fetch(`http://127.0.0.1:${address.port}/api/health`)
    const body = await response.json()

    assert.equal(response.status, 200)
    assert.equal(body.status, 'ok')
    assert.equal(body.service, 'hooklab-api')
  } finally {
    await new Promise((resolve) => server.close(resolve))
  }
})
