import assert from 'node:assert/strict'
import { Buffer } from 'node:buffer'
import { once } from 'node:events'
import process from 'node:process'
import { PassThrough, Readable } from 'node:stream'
import test from 'node:test'
import handler from './[...path].js'

test('proxies the same-origin API path to API_BASE_URL and preserves a request body', async () => {
  const originalApiBaseUrl = process.env.API_BASE_URL
  const originalFetch = globalThis.fetch
  process.env.API_BASE_URL = 'https://hooklab-api.example'

  let observedUrl
  let observedBody = ''
  globalThis.fetch = async (url, options) => {
    observedUrl = String(url)
    assert.equal(options.method, 'POST')
    assert.equal(options.headers.get('content-type'), 'text/plain')
    for await (const chunk of options.body) {
      observedBody += Buffer.from(chunk).toString()
    }
    return new Response('accepted', {
      status: 202,
      headers: {
        'content-type': 'text/plain',
        'set-cookie': 'session=opaque; HttpOnly; Secure; SameSite=Lax',
      },
    })
  }

  try {
    const req = Readable.from(['raw payload'])
    req.method = 'POST'
    req.url = '/api-proxy/hooks?source=test'
    req.headers = { 'content-type': 'text/plain' }

    const res = new PassThrough()
    res.headers = {}
    res.setHeader = (name, value) => {
      res.headers[name.toLowerCase()] = value
    }
    res.headersSent = false
    const chunks = []
    res.on('data', (chunk) => chunks.push(chunk))
    const finished = once(res, 'finish')

    await handler(req, res)
    await finished

    assert.equal(
      observedUrl,
      'https://hooklab-api.example/api/hooks?source=test',
    )
    assert.equal(observedBody, 'raw payload')
    assert.equal(res.statusCode, 202)
    assert.equal(Buffer.concat(chunks).toString(), 'accepted')
    assert.deepEqual(res.headers['set-cookie'], [
      'session=opaque; HttpOnly; Secure; SameSite=Lax',
    ])
  } finally {
    globalThis.fetch = originalFetch
    if (originalApiBaseUrl === undefined) {
      delete process.env.API_BASE_URL
    } else {
      process.env.API_BASE_URL = originalApiBaseUrl
    }
  }
})

test('returns an explicit configuration error if API_BASE_URL is missing', async () => {
  const originalApiBaseUrl = process.env.API_BASE_URL
  delete process.env.API_BASE_URL

  try {
    const req = Readable.from([])
    req.method = 'GET'
    req.url = '/api-proxy/health'
    req.headers = {}

    const res = new PassThrough()
    res.headers = {}
    res.setHeader = (name, value) => {
      res.headers[name.toLowerCase()] = value
    }
    const chunks = []
    res.on('data', (chunk) => chunks.push(chunk))
    const finished = once(res, 'finish')

    await handler(req, res)
    await finished

    assert.equal(res.statusCode, 503)
    assert.deepEqual(JSON.parse(Buffer.concat(chunks).toString()), {
      error: 'API_BASE_URL is not configured',
    })
  } finally {
    if (originalApiBaseUrl !== undefined) {
      process.env.API_BASE_URL = originalApiBaseUrl
    }
  }
})
