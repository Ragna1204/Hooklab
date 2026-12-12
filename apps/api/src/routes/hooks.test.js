import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import test from 'node:test'
import { createApp } from '../app.js'

const ACTIVE_ENDPOINT_ID = randomBytes(32).toString('base64url')
const NON_CANONICAL_ENDPOINT_ID = `${ACTIVE_ENDPOINT_ID.slice(0, -1)}B`
const ENDPOINT_REF = '507f1f77bcf86cd799439011'

function createModels({ endpoint, createRequest } = {}) {
  const requests = []
  const state = { endpointLookups: 0 }
  const activeEndpoint = endpoint === undefined
    ? {
        _id: ENDPOINT_REF,
        endpointId: ACTIVE_ENDPOINT_ID,
        active: true,
        deletedAt: null,
      }
    : endpoint

  return {
    requests,
    state,
    EndpointModel: {
      async findOne(filter) {
        state.endpointLookups += 1
        if (!activeEndpoint) return null
        return (
          activeEndpoint.endpointId === filter.endpointId &&
          activeEndpoint.active === filter.active &&
          activeEndpoint.deletedAt === filter.deletedAt
        )
          ? activeEndpoint
          : null
      },
    },
    WebhookRequestModel: {
      async create(values) {
        if (createRequest) return createRequest(values)
        requests.push(values)
        return values
      },
    },
  }
}

async function withServer(run, options = {}) {
  const models = createModels(options)
  const server = createApp({
    ...models,
    allowedOrigins: ['http://localhost:5173'],
    webhookBodyLimit: options.webhookBodyLimit || 1024,
  }).listen(0)
  await new Promise((resolve) => server.once('listening', resolve))

  try {
    await run(`http://127.0.0.1:${server.address().port}`, models)
  } finally {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()))
    })
  }
}

function hookUrl(baseUrl, endpointId = ACTIVE_ENDPOINT_ID, suffix = '') {
  return `${baseUrl}/api/hooks/${endpointId}${suffix}`
}

test('captures arbitrary webhook bodies before JSON parsing and acknowledges receipt', async () => {
  await withServer(async (baseUrl, { requests }) => {
    const response = await fetch(hookUrl(baseUrl, ACTIVE_ENDPOINT_ID, '?event=created'), {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{"event":"created"}',
    })

    assert.equal(response.status, 202)
    assert.deepEqual(await response.json(), { received: true })
    assert.equal(requests.length, 1)
    assert.equal(requests[0].endpointRef, ENDPOINT_REF)
    assert.equal(requests[0].method, 'POST')
    assert.equal(requests[0].originalUrl, `/api/hooks/${ACTIVE_ENDPOINT_ID}?event=created`)
    assert.deepEqual(requests[0].query, { event: 'created' })
    assert.equal(requests[0].contentType, 'application/json')
    assert.deepEqual(requests[0].rawBody, Buffer.from('{"event":"created"}'))
    assert.equal(requests[0].bodyByteLength, Buffer.byteLength('{"event":"created"}'))
  })
})

test('captures plain text, invalid JSON, binary, empty, and non-POST webhook bodies', async () => {
  await withServer(async (baseUrl, { requests }) => {
    const payloads = [
      { method: 'POST', body: 'plain text', contentType: 'text/plain' },
      {
        method: 'POST',
        body: 'event=created',
        contentType: 'application/x-www-form-urlencoded',
      },
      { method: 'POST', body: '{not json', contentType: 'application/json' },
      {
        method: 'PUT',
        body: new Uint8Array([0, 255, 1, 2]),
        contentType: 'application/octet-stream',
      },
      { method: 'PATCH', body: undefined, contentType: undefined },
    ]

    for (const payload of payloads) {
      const response = await fetch(hookUrl(baseUrl), {
        method: payload.method,
        headers: payload.contentType ? { 'content-type': payload.contentType } : {},
        ...(payload.body === undefined ? {} : { body: payload.body }),
      })
      assert.equal(response.status, 202)
    }

    assert.equal(requests.length, payloads.length)
    assert.equal(requests[0].rawBody.toString(), 'plain text')
    assert.equal(requests[1].rawBody.toString(), 'event=created')
    assert.equal(requests[2].rawBody.toString(), '{not json')
    assert.deepEqual(requests[3].rawBody, Buffer.from([0, 255, 1, 2]))
    assert.equal(requests[4].rawBody.length, 0)
    assert.equal(requests[3].method, 'PUT')
    assert.equal(requests[4].method, 'PATCH')
  })
})

test('redacts sensitive headers without requiring authentication or an Origin header', async () => {
  await withServer(async (baseUrl, { requests }) => {
    const response = await fetch(hookUrl(baseUrl), {
      method: 'POST',
      headers: {
        Authorization: 'Bearer secret-token',
        'X-API-Key': 'api-secret',
        'X-Custom-Token': 'token-secret',
        'X-Hub-Signature-256': 'signature-secret',
        Cookie: 'session=secret',
        'X-Safe-Header': 'visible',
      },
      body: 'payload',
    })

    assert.equal(response.status, 202)
    assert.equal(requests[0].redactedHeaders.authorization, '[REDACTED]')
    assert.equal(requests[0].redactedHeaders['x-api-key'], '[REDACTED]')
    assert.equal(requests[0].redactedHeaders['x-custom-token'], '[REDACTED]')
    assert.equal(requests[0].redactedHeaders['x-hub-signature-256'], '[REDACTED]')
    assert.equal(requests[0].redactedHeaders.cookie, '[REDACTED]')
    assert.equal(requests[0].redactedHeaders['x-safe-header'], 'visible')
    assert.equal(JSON.stringify(requests[0].redactedHeaders).includes('secret'), false)
  })
})

test('rejects malformed and unavailable webhook endpoints with the same 404', async () => {
  const inactiveEndpoint = {
    _id: ENDPOINT_REF,
    endpointId: ACTIVE_ENDPOINT_ID,
    active: false,
    deletedAt: null,
  }
  const deletedEndpoint = {
    _id: ENDPOINT_REF,
    endpointId: ACTIVE_ENDPOINT_ID,
    active: true,
    deletedAt: new Date(),
  }
  const scenarios = [
    { endpointId: 'not-an-endpoint-id', endpointLookups: 0 },
    { endpointId: NON_CANONICAL_ENDPOINT_ID, endpointLookups: 0 },
    { endpoint: null, endpointLookups: 1 },
    { endpoint: inactiveEndpoint, endpointLookups: 1 },
    { endpoint: deletedEndpoint, endpointLookups: 1 },
  ]

  const results = []
  for (const scenario of scenarios) {
    await withServer(async (baseUrl, { requests, state }) => {
      const endpointId = scenario.endpointId || ACTIVE_ENDPOINT_ID
      const response = await fetch(hookUrl(baseUrl, endpointId), {
        method: 'POST',
        body: 'payload',
      })
      results.push({ status: response.status, body: await response.json() })
      assert.equal(requests.length, 0)
      assert.equal(state.endpointLookups, scenario.endpointLookups)
    }, scenario)
  }

  assert.deepEqual(results, Array(5).fill({
    status: 404,
    body: {
      error: {
        code: 'WEBHOOK_ENDPOINT_NOT_FOUND',
        message: 'Webhook endpoint not found',
      },
    },
  }))
})

test('enforces the webhook-only body limit and rejects compressed bodies safely', async () => {
  await withServer(async (baseUrl, { requests }) => {
    const oversized = await fetch(hookUrl(baseUrl), {
      method: 'POST',
      body: 'oversized',
    })
    assert.equal(oversized.status, 413)
    assert.equal((await oversized.json()).error.code, 'BODY_TOO_LARGE')

    const compressed = await fetch(hookUrl(baseUrl), {
      method: 'POST',
      headers: { 'content-encoding': 'gzip' },
      body: 'not-compressed',
    })
    assert.equal(compressed.status, 415)
    assert.equal((await compressed.json()).error.code, 'UNSUPPORTED_CONTENT_ENCODING')
    assert.equal(requests.length, 0)
  }, { webhookBodyLimit: 4 })
})

test('does not acknowledge a webhook when request persistence fails', async () => {
  await withServer(async (baseUrl) => {
    const response = await fetch(hookUrl(baseUrl), {
      method: 'POST',
      headers: { Authorization: 'Bearer secret-token' },
      body: 'private payload',
    })
    const body = await response.json()

    assert.equal(response.status, 500)
    assert.deepEqual(body, {
      error: {
        code: 'INTERNAL_ERROR',
        message: 'Internal server error',
      },
    })
    assert.equal(JSON.stringify(body).includes('secret-token'), false)
    assert.equal(JSON.stringify(body).includes('private payload'), false)
  }, {
    createRequest() {
      throw new Error('Database unavailable')
    },
  })
})
