import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import jwt from 'jsonwebtoken'
import test from 'node:test'
import { createApp } from '../app.js'

const JWT_SECRET = 'test-secret-with-at-least-thirty-two-bytes'
const CLIENT_ORIGIN = 'http://localhost:5173'
const OWNER_ID = 'user-1'
const OTHER_USER_ID = 'user-2'
const OWNER_ENDPOINT_ID = randomBytes(32).toString('base64url')
const OTHER_ENDPOINT_ID = randomBytes(32).toString('base64url')
const OWNER_ENDPOINT_REF = '507f1f77bcf86cd799439011'

function createModels({ endpoints = [], requests = [] } = {}) {
  function findMatchingEndpoint(filter) {
    return endpoints.find((endpoint) => (
      endpoint.endpointId === filter.endpointId &&
      String(endpoint.ownerId) === String(filter.ownerId) &&
      endpoint.deletedAt === filter.deletedAt
    )) || null
  }

  function matchingRequests(filter) {
    return requests.filter((request) => (
      String(request.endpointRef) === String(filter.endpointRef)
    ))
  }

  return {
    UserModel: {
      async findById(id) {
        return [OWNER_ID, OTHER_USER_ID].includes(String(id)) ? { _id: id } : null
      },
    },
    EndpointModel: {
      async findOne(filter) {
        return findMatchingEndpoint(filter)
      },
    },
    WebhookRequestModel: {
      find(filter) {
        let results = matchingRequests(filter)
        const query = {
          sort({ createdAt }) {
            results = results.toSorted((left, right) => (
              createdAt * (left.createdAt - right.createdAt)
            ))
            return query
          },
          skip(offset) {
            results = results.slice(offset)
            return query
          },
          limit(limit) {
            return Promise.resolve(results.slice(0, limit))
          },
        }
        return query
      },
      async countDocuments(filter) {
        return matchingRequests(filter).length
      },
    },
  }
}

function endpoint({
  _id = OWNER_ENDPOINT_REF,
  endpointId = OWNER_ENDPOINT_ID,
  ownerId = OWNER_ID,
  deletedAt = null,
} = {}) {
  return { _id, endpointId, ownerId, deletedAt }
}

function webhookRequest({
  _id,
  endpointRef = OWNER_ENDPOINT_REF,
  createdAt,
  method = 'POST',
  rawBody = Buffer.from('private body'),
  redactedHeaders = { authorization: '[REDACTED]' },
} = {}) {
  return {
    _id,
    endpointRef,
    method,
    originalUrl: '/api/hooks/example?event=created',
    query: { event: 'created' },
    redactedHeaders,
    rawBody,
    bodyByteLength: rawBody.length,
    contentType: 'application/json',
    receivedAt: createdAt,
    createdAt,
  }
}

function sessionCookie(userId) {
  const token = jwt.sign({ sub: userId }, JWT_SECRET, {
    algorithm: 'HS256',
    expiresIn: '1h',
    issuer: 'hooklab',
  })
  return `hooklab_session=${token}`
}

async function withServer(run, options = {}) {
  const server = createApp({
    ...createModels(options),
    jwtSecret: JWT_SECRET,
    allowedOrigins: [CLIENT_ORIGIN],
  }).listen(0)
  await new Promise((resolve) => server.once('listening', resolve))

  try {
    await run(`http://127.0.0.1:${server.address().port}`)
  } finally {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()))
    })
  }
}

function historyUrl(baseUrl, endpointId = OWNER_ENDPOINT_ID, query = '') {
  return `${baseUrl}/api/endpoints/${endpointId}/requests${query}`
}

function historyOptions(userId) {
  return { headers: { cookie: sessionCookie(userId) } }
}

test('request history requires authentication', async () => {
  await withServer(async (baseUrl) => {
    const response = await fetch(historyUrl(baseUrl))

    assert.equal(response.status, 401)
    assert.equal((await response.json()).error.code, 'UNAUTHENTICATED')
  }, { endpoints: [endpoint()] })
})

test('an owner receives request summaries without raw bodies', async () => {
  const createdAt = new Date('2026-01-01T00:00:00.000Z')
  await withServer(async (baseUrl) => {
    const response = await fetch(historyUrl(baseUrl), historyOptions(OWNER_ID))
    const body = await response.json()

    assert.equal(response.status, 200)
    assert.deepEqual(body.pagination, {
      page: 1,
      limit: 20,
      total: 1,
      totalPages: 1,
    })
    assert.deepEqual(body.requests, [{
      id: 'request-1',
      method: 'POST',
      originalUrl: '/api/hooks/example?event=created',
      query: { event: 'created' },
      redactedHeaders: { authorization: '[REDACTED]' },
      bodyByteLength: 12,
      contentType: 'application/json',
      receivedAt: createdAt.toJSON(),
      createdAt: createdAt.toJSON(),
    }])
    assert.equal(JSON.stringify(body).includes('private body'), false)
  }, {
    endpoints: [endpoint()],
    requests: [webhookRequest({ _id: 'request-1', createdAt })],
  })
})

test('unknown and unauthorized endpoints return the same generic 404', async () => {
  await withServer(async (baseUrl) => {
    const unknown = await fetch(
      historyUrl(baseUrl, randomBytes(32).toString('base64url')),
      historyOptions(OWNER_ID),
    )
    const unauthorized = await fetch(
      historyUrl(baseUrl, OTHER_ENDPOINT_ID),
      historyOptions(OWNER_ID),
    )

    assert.equal(unknown.status, 404)
    assert.equal(unauthorized.status, 404)
    assert.deepEqual(await unknown.json(), await unauthorized.json())
  }, {
    endpoints: [
      endpoint(),
      endpoint({
        _id: '507f1f77bcf86cd799439012',
        endpointId: OTHER_ENDPOINT_ID,
        ownerId: OTHER_USER_ID,
      }),
    ],
  })
})

test('returns empty history with pagination metadata', async () => {
  await withServer(async (baseUrl) => {
    const response = await fetch(historyUrl(baseUrl), historyOptions(OWNER_ID))
    const body = await response.json()

    assert.equal(response.status, 200)
    assert.deepEqual(body.requests, [])
    assert.deepEqual(body.pagination, {
      page: 1,
      limit: 20,
      total: 0,
      totalPages: 0,
    })
  }, { endpoints: [endpoint()] })
})

test('sorts request history newest first and paginates it', async () => {
  const requests = [
    webhookRequest({ _id: 'first', createdAt: new Date('2026-01-01T00:00:00.000Z') }),
    webhookRequest({ _id: 'second', createdAt: new Date('2026-01-02T00:00:00.000Z') }),
    webhookRequest({ _id: 'third', createdAt: new Date('2026-01-03T00:00:00.000Z') }),
  ]
  await withServer(async (baseUrl) => {
    const sorted = await fetch(historyUrl(baseUrl), historyOptions(OWNER_ID))
    assert.deepEqual((await sorted.json()).requests.map((request) => request.id), [
      'third',
      'second',
      'first',
    ])

    const paged = await fetch(
      historyUrl(baseUrl, OWNER_ENDPOINT_ID, '?page=2&limit=2'),
      historyOptions(OWNER_ID),
    )
    const body = await paged.json()
    assert.deepEqual(body.requests.map((request) => request.id), ['first'])
    assert.deepEqual(body.pagination, {
      page: 2,
      limit: 2,
      total: 3,
      totalPages: 2,
    })
  }, { endpoints: [endpoint()], requests })
})

test('caps request history page size at 100 and rejects invalid pagination', async () => {
  const requests = Array.from({ length: 101 }, (_, index) => webhookRequest({
    _id: `request-${index}`,
    createdAt: new Date(2026, 0, index + 1),
  }))
  await withServer(async (baseUrl) => {
    const capped = await fetch(
      historyUrl(baseUrl, OWNER_ENDPOINT_ID, '?limit=101'),
      historyOptions(OWNER_ID),
    )
    const cappedBody = await capped.json()
    assert.equal(capped.status, 200)
    assert.equal(cappedBody.requests.length, 100)
    assert.equal(cappedBody.pagination.limit, 100)
    assert.equal(cappedBody.pagination.totalPages, 2)

    for (const query of ['?page=0', '?page=1.5', '?limit=0', '?limit=invalid']) {
      const response = await fetch(
        historyUrl(baseUrl, OWNER_ENDPOINT_ID, query),
        historyOptions(OWNER_ID),
      )
      assert.equal(response.status, 400, query)
      assert.equal((await response.json()).error.code, 'VALIDATION_ERROR')
    }
  }, { endpoints: [endpoint()], requests })
})
