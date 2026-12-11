import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import jwt from 'jsonwebtoken'
import test from 'node:test'
import { createApp } from '../app.js'

const JWT_SECRET = 'test-secret-with-at-least-thirty-two-bytes'
const CLIENT_ORIGIN = 'http://localhost:5173'
const PUBLIC_WEBHOOK_BASE_URL = 'https://hooks.example.test'
const users = new Map([
  ['user-1', { _id: 'user-1' }],
  ['user-2', { _id: 'user-2' }],
])

function createModels() {
  const endpoints = new Map()
  let nextId = 1

  function matches(endpoint, filter) {
    return Object.entries(filter).every(([key, value]) => {
      if (key === 'deletedAt' && value === null) {
        return endpoint.deletedAt === null
      }
      return String(endpoint[key]) === String(value)
    })
  }

  return {
    endpoints,
    UserModel: {
      async findById(id) {
        return users.get(String(id)) || null
      },
    },
    EndpointModel: {
      async create(values) {
        const now = new Date()
        const endpoint = {
          _id: String(nextId++).padStart(24, '0'),
          endpointId: randomBytes(32).toString('base64url'),
          active: true,
          deletedAt: null,
          createdAt: now,
          updatedAt: now,
          ...values,
        }
        endpoints.set(endpoint._id, endpoint)
        return endpoint
      },
      async find(filter) {
        return [...endpoints.values()].filter((endpoint) => matches(endpoint, filter))
      },
      async findOne(filter) {
        return [...endpoints.values()].find((endpoint) => matches(endpoint, filter)) || null
      },
      async findOneAndUpdate(filter, update) {
        const endpoint = [...endpoints.values()].find((item) => matches(item, filter))
        if (!endpoint) return null
        Object.assign(endpoint, update.$set, { updatedAt: new Date() })
        return endpoint
      },
    },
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

async function withServer(run) {
  const models = createModels()
  const server = createApp({
    ...models,
    jwtSecret: JWT_SECRET,
    allowedOrigins: [CLIENT_ORIGIN],
    publicWebhookBaseUrl: PUBLIC_WEBHOOK_BASE_URL,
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

function requestOptions(userId, { method = 'GET', body } = {}) {
  return {
    method,
    headers: {
      cookie: sessionCookie(userId),
      ...(method === 'GET' ? {} : { origin: CLIENT_ORIGIN }),
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  }
}

async function createEndpoint(baseUrl, userId, name = 'Orders') {
  const response = await fetch(
    `${baseUrl}/api/endpoints`,
    requestOptions(userId, { method: 'POST', body: { name } }),
  )
  return { response, body: await response.json() }
}

test('creates endpoints with unique public IDs and URLs from PUBLIC_WEBHOOK_BASE_URL', async () => {
  await withServer(async (baseUrl) => {
    const first = await createEndpoint(baseUrl, 'user-1', 'Orders')
    const second = await createEndpoint(baseUrl, 'user-1', 'Billing')

    assert.equal(first.response.status, 201)
    assert.equal(first.body.endpoint.name, 'Orders')
    assert.equal(first.body.endpoint.active, true)
    assert.match(first.body.endpoint.endpointId, /^[A-Za-z0-9_-]{43}$/)
    assert.equal(
      first.body.endpoint.webhookUrl,
      `${PUBLIC_WEBHOOK_BASE_URL}/api/hooks/${first.body.endpoint.endpointId}`,
    )
    assert.notEqual(first.body.endpoint.endpointId, second.body.endpoint.endpointId)
    assert.ok(!first.body.endpoint.webhookUrl.includes('API_BASE_URL'))
  })
})

test('lists and retrieves only endpoints owned by the authenticated user', async () => {
  await withServer(async (baseUrl) => {
    const created = await createEndpoint(baseUrl, 'user-1')
    const id = created.body.endpoint.id
    await createEndpoint(baseUrl, 'user-2', 'Private')

    const list = await fetch(`${baseUrl}/api/endpoints`, requestOptions('user-1'))
    const listBody = await list.json()
    assert.equal(list.status, 200)
    assert.equal(listBody.endpoints.length, 1)
    assert.equal(listBody.endpoints[0].id, id)

    const details = await fetch(
      `${baseUrl}/api/endpoints/${id}`,
      requestOptions('user-1'),
    )
    assert.equal(details.status, 200)
    assert.equal((await details.json()).endpoint.id, id)
  })
})

test('renames and toggles endpoint active status', async () => {
  await withServer(async (baseUrl) => {
    const created = await createEndpoint(baseUrl, 'user-1')
    const id = created.body.endpoint.id

    const renamed = await fetch(
      `${baseUrl}/api/endpoints/${id}`,
      requestOptions('user-1', { method: 'PATCH', body: { name: 'Renamed' } }),
    )
    assert.equal(renamed.status, 200)
    assert.equal((await renamed.json()).endpoint.name, 'Renamed')

    const deactivated = await fetch(
      `${baseUrl}/api/endpoints/${id}`,
      requestOptions('user-1', { method: 'PATCH', body: { active: false } }),
    )
    assert.equal(deactivated.status, 200)
    assert.equal((await deactivated.json()).endpoint.active, false)
    const hiddenFromList = await fetch(
      `${baseUrl}/api/endpoints`,
      requestOptions('user-1'),
    )
    const listedAfterDeactivation = (await hiddenFromList.json()).endpoints
    assert.equal(listedAfterDeactivation.length, 1)
    assert.equal(listedAfterDeactivation[0].id, id)
    assert.equal(listedAfterDeactivation[0].active, false)

    const reactivated = await fetch(
      `${baseUrl}/api/endpoints/${id}`,
      requestOptions('user-1', { method: 'PATCH', body: { active: true } }),
    )
    assert.equal(reactivated.status, 200)
    assert.equal((await reactivated.json()).endpoint.active, true)
    const visibleAgain = await fetch(
      `${baseUrl}/api/endpoints`,
      requestOptions('user-1'),
    )
    assert.equal((await visibleAgain.json()).endpoints.length, 1)
  })
})

test('soft-deletes endpoints and excludes them from listing and retrieval', async () => {
  await withServer(async (baseUrl, { endpoints }) => {
    const created = await createEndpoint(baseUrl, 'user-1')
    const id = created.body.endpoint.id

    const deleted = await fetch(
      `${baseUrl}/api/endpoints/${id}`,
      requestOptions('user-1', { method: 'DELETE' }),
    )
    const deletedBody = await deleted.json()
    assert.equal(deleted.status, 200)
    assert.ok(deletedBody.endpoint.deletedAt)
    assert.ok(endpoints.has(id))

    const list = await fetch(`${baseUrl}/api/endpoints`, requestOptions('user-1'))
    assert.deepEqual((await list.json()).endpoints, [])

    const details = await fetch(
      `${baseUrl}/api/endpoints/${id}`,
      requestOptions('user-1'),
    )
    assert.equal(details.status, 404)
  })
})

test('requires authentication for endpoint management routes', async () => {
  await withServer(async (baseUrl) => {
    const paths = [
      ['/api/endpoints', 'GET'],
      ['/api/endpoints', 'POST'],
      ['/api/endpoints/000000000000000000000001', 'GET'],
      ['/api/endpoints/000000000000000000000001', 'PATCH'],
      ['/api/endpoints/000000000000000000000001', 'DELETE'],
    ]

    for (const [path, method] of paths) {
      const response = await fetch(`${baseUrl}${path}`, {
        method,
        headers: {
          ...(method === 'GET' ? {} : { origin: CLIENT_ORIGIN }),
          ...(method === 'POST' || method === 'PATCH'
            ? { 'content-type': 'application/json' }
            : {}),
        },
        ...(method === 'POST' || method === 'PATCH'
          ? { body: JSON.stringify({ name: 'Test', active: true }) }
          : {}),
      })
      assert.equal(response.status, 401, `${method} ${path}`)
    }
  })
})

test('prevents another user from reading, updating, or deleting an endpoint', async () => {
  await withServer(async (baseUrl, { endpoints }) => {
    const created = await createEndpoint(baseUrl, 'user-1')
    const id = created.body.endpoint.id
    const endpointBefore = { ...endpoints.get(id) }

    const get = await fetch(
      `${baseUrl}/api/endpoints/${id}`,
      requestOptions('user-2'),
    )
    const patch = await fetch(
      `${baseUrl}/api/endpoints/${id}`,
      requestOptions('user-2', { method: 'PATCH', body: { name: 'Stolen' } }),
    )
    const remove = await fetch(
      `${baseUrl}/api/endpoints/${id}`,
      requestOptions('user-2', { method: 'DELETE' }),
    )

    for (const response of [get, patch, remove]) {
      assert.equal(response.status, 404)
      assert.equal((await response.json()).error.code, 'ENDPOINT_NOT_FOUND')
    }
    assert.equal(endpoints.get(id).name, endpointBefore.name)
    assert.equal(endpoints.get(id).deletedAt, null)
  })
})

test('validates endpoint create and update inputs', async () => {
  await withServer(async (baseUrl) => {
    const invalidCreate = await fetch(
      `${baseUrl}/api/endpoints`,
      requestOptions('user-1', { method: 'POST', body: { name: ' ' } }),
    )
    assert.equal(invalidCreate.status, 400)
    assert.equal((await invalidCreate.json()).error.code, 'VALIDATION_ERROR')

    const created = await createEndpoint(baseUrl, 'user-1')
    const invalidUpdate = await fetch(
      `${baseUrl}/api/endpoints/${created.body.endpoint.id}`,
      requestOptions('user-1', { method: 'PATCH', body: {} }),
    )
    assert.equal(invalidUpdate.status, 400)
    assert.equal((await invalidUpdate.json()).error.code, 'VALIDATION_ERROR')
  })
})
