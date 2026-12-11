import assert from 'node:assert/strict'
import bcrypt from 'bcryptjs'
import test from 'node:test'
import { createApp } from '../app.js'

const JWT_SECRET = 'test-secret-with-at-least-thirty-two-bytes'
const CLIENT_ORIGIN = 'http://localhost:5173'

function createUserStore() {
  const usersByEmail = new Map()
  const usersById = new Map()
  let nextId = 1

  return {
    async create(values) {
      if (usersByEmail.has(values.email)) {
        const error = new Error('Duplicate email')
        error.code = 11000
        error.keyPattern = { email: 1 }
        throw error
      }

      const now = new Date().toISOString()
      const user = {
        _id: String(nextId++),
        ...values,
        createdAt: now,
        updatedAt: now,
      }
      usersByEmail.set(user.email, user)
      usersById.set(user._id, user)
      return user
    },
    findOne({ email }) {
      const query = Promise.resolve(usersByEmail.get(email) || null)
      query.select = () => query
      return query
    },
    findById(id) {
      return Promise.resolve(usersById.get(String(id)) || null)
    },
  }
}

async function withServer(run, options = {}) {
  const server = createApp({
    UserModel: options.UserModel || createUserStore(),
    jwtSecret: JWT_SECRET,
    cookieSecure: true,
    cookieSameSite: 'lax',
    allowedOrigins: [CLIENT_ORIGIN],
  }).listen(0)

  await new Promise((resolve) => server.once('listening', resolve))
  const address = server.address()

  try {
    await run(`http://127.0.0.1:${address.port}`)
  } finally {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()))
    })
  }
}

function postOptions(body, includeOrigin = true) {
  return {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      ...(includeOrigin ? { origin: CLIENT_ORIGIN } : {}),
    },
    body: JSON.stringify(body),
  }
}

function cookiePair(response) {
  const cookie = response.headers.getSetCookie()[0]
  return cookie.split(';', 1)[0]
}

test('register normalizes email, hashes password, and returns a secure HttpOnly cookie without the hash', async () => {
  await withServer(async (baseUrl) => {
    const response = await fetch(
      `${baseUrl}/api/auth/register`,
      postOptions({
        name: ' Ada ',
        email: 'ADA@example.com',
        password: 'a-secure-password',
      }),
    )
    const body = await response.json()
    const cookie = response.headers.getSetCookie()[0]

    assert.equal(response.status, 201)
    assert.deepEqual(body.user, {
      id: '1',
      name: 'Ada',
      email: 'ada@example.com',
      createdAt: body.user.createdAt,
      updatedAt: body.user.updatedAt,
    })
    assert.equal(Object.hasOwn(body.user, 'passwordHash'), false)
    assert.match(cookie, /^hooklab_session=/)
    assert.match(cookie, /HttpOnly/i)
    assert.match(cookie, /Secure/i)
    assert.match(cookie, /SameSite=Lax/i)
    assert.match(cookie, /Path=\/api/i)

    const meResponse = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { cookie: cookiePair(response) },
    })
    const me = await meResponse.json()
    assert.equal(meResponse.status, 200)
    assert.equal(me.user.email, 'ada@example.com')
    assert.equal(Object.hasOwn(me.user, 'passwordHash'), false)
  })
})

test('duplicate registration returns a conflict and validation errors are structured', async () => {
  await withServer(async (baseUrl) => {
    const registration = {
      name: 'Ada',
      email: 'ada@example.com',
      password: 'a-secure-password',
    }

    assert.equal(
      (await fetch(
        `${baseUrl}/api/auth/register`,
        postOptions(registration),
      )).status,
      201,
    )

    const duplicate = await fetch(
      `${baseUrl}/api/auth/register`,
      postOptions({ ...registration, email: ' ADA@EXAMPLE.COM ' }),
    )
    const duplicateBody = await duplicate.json()
    assert.equal(duplicate.status, 409)
    assert.equal(duplicateBody.error.code, 'EMAIL_ALREADY_REGISTERED')

    const invalid = await fetch(
      `${baseUrl}/api/auth/register`,
      postOptions({ ...registration, email: 'not-an-email' }),
    )
    const invalidBody = await invalid.json()
    assert.equal(invalid.status, 400)
    assert.equal(invalidBody.error.code, 'VALIDATION_ERROR')
    assert.ok(Array.isArray(invalidBody.error.details))
  })
})

test('login rejects invalid credentials with a generic response', async () => {
  const UserModel = createUserStore()
  await UserModel.create({
    name: 'Ada',
    email: 'ada@example.com',
    passwordHash: await bcrypt.hash('correct-password', 4),
  })

  await withServer(async (baseUrl) => {
    const response = await fetch(
      `${baseUrl}/api/auth/login`,
      postOptions({
        email: 'ada@example.com',
        password: 'incorrect-password',
      }),
    )
    const body = await response.json()

    assert.equal(response.status, 401)
    assert.deepEqual(body.error, {
      code: 'INVALID_CREDENTIALS',
      message: 'Invalid email or password',
    })
    assert.equal(response.headers.get('set-cookie'), null)
  }, { UserModel })
})

test('login authenticates a registered user and restores the session through /me', async () => {
  await withServer(async (baseUrl) => {
    const registration = await fetch(
      `${baseUrl}/api/auth/register`,
      postOptions({
        name: 'Ada',
        email: 'ada@example.com',
        password: 'a-secure-password',
      }),
    )
    assert.equal(registration.status, 201)

    const login = await fetch(
      `${baseUrl}/api/auth/login`,
      postOptions({
        email: 'ADA@example.com',
        password: 'a-secure-password',
      }),
    )
    const loginBody = await login.json()
    assert.equal(login.status, 200)
    assert.equal(loginBody.user.email, 'ada@example.com')
    assert.equal(Object.hasOwn(loginBody.user, 'passwordHash'), false)

    const me = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { cookie: cookiePair(login) },
    })
    assert.equal(me.status, 200)
    assert.equal((await me.json()).user.id, loginBody.user.id)
  })
})

test('me requires authentication and logout clears the matching cookie', async () => {
  await withServer(async (baseUrl) => {
    const unauthorized = await fetch(`${baseUrl}/api/auth/me`)
    const unauthorizedBody = await unauthorized.json()
    assert.equal(unauthorized.status, 401)
    assert.equal(unauthorizedBody.error.code, 'UNAUTHENTICATED')

    const login = await fetch(
      `${baseUrl}/api/auth/register`,
      postOptions({
        name: 'Ada',
        email: 'ada@example.com',
        password: 'a-secure-password',
      }),
    )
    const cookie = cookiePair(login)
    const authenticated = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { cookie },
    })
    assert.equal(authenticated.status, 200)

    const logout = await fetch(
      `${baseUrl}/api/auth/logout`,
      postOptions({}, true),
    )
    const clearedCookie = logout.headers.getSetCookie()[0]

    assert.equal(logout.status, 200)
    assert.equal((await logout.json()).success, true)
    assert.match(clearedCookie, /^hooklab_session=;/)
    assert.match(clearedCookie, /Path=\/api/i)
    assert.match(clearedCookie, /Expires=/i)

    const loggedOut = await fetch(`${baseUrl}/api/auth/me`)
    assert.equal(loggedOut.status, 401)
  })
})

test('browser mutations require an allowed Origin', async () => {
  await withServer(async (baseUrl) => {
    const response = await fetch(
      `${baseUrl}/api/auth/register`,
      postOptions(
        {
          name: 'Ada',
          email: 'ada@example.com',
          password: 'a-secure-password',
        },
        false,
      ),
    )
    const body = await response.json()

    assert.equal(response.status, 403)
    assert.equal(body.error.code, 'ORIGIN_REQUIRED')
  })
})

test('login attempts are rate limited', async () => {
  await withServer(async (baseUrl) => {
    let response
    for (let attempt = 0; attempt < 11; attempt += 1) {
      response = await fetch(
        `${baseUrl}/api/auth/login`,
        postOptions({
          email: 'missing@example.com',
          password: 'incorrect-password',
        }),
      )
    }

    const body = await response.json()
    assert.equal(response.status, 429)
    assert.equal(body.error.code, 'RATE_LIMITED')
  })
})
