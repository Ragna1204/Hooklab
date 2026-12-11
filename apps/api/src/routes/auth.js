import { Router } from 'express'
import { rateLimit } from 'express-rate-limit'
import jwt from 'jsonwebtoken'
import { env } from '../config/env.js'
import { HttpError } from '../errors/HttpError.js'
import { createRequireAuth, AUTH_COOKIE_NAME } from '../middleware/requireAuth.js'
import { User } from '../models/User.js'
import { hashPassword, verifyPassword } from '../utils/password.js'
import { loginSchema, registerSchema } from '../validation/authSchemas.js'

const TOKEN_TTL_SECONDS = 60 * 60
const TOKEN_TTL_MS = TOKEN_TTL_SECONDS * 1000
function parseBody(schema, body) {
  const result = schema.safeParse(body)
  if (!result.success) {
    throw new HttpError(
      400,
      'VALIDATION_ERROR',
      'Request validation failed',
      result.error.issues.map((issue) => ({
        field: issue.path.join('.'),
        message: issue.message,
      })),
    )
  }
  return result.data
}

function assertJwtSecret(secret) {
  if (!secret || Buffer.byteLength(secret) < 32) {
    throw new HttpError(
      503,
      'AUTH_NOT_CONFIGURED',
      'Authentication is not configured',
    )
  }
}

function cookieOptions(cookieSecure, cookieSameSite) {
  return {
    httpOnly: true,
    secure: cookieSecure,
    sameSite: cookieSameSite,
    path: '/api',
    maxAge: TOKEN_TTL_MS,
  }
}

function publicUser(user) {
  return {
    id: String(user._id),
    name: user.name,
    email: user.email,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  }
}

function setSessionCookie(res, user, jwtSecret, cookieSecure, cookieSameSite) {
  const token = jwt.sign(
    { sub: String(user._id) },
    jwtSecret,
    {
      algorithm: 'HS256',
      expiresIn: TOKEN_TTL_SECONDS,
      issuer: 'hooklab',
    },
  )
  res.cookie(
    AUTH_COOKIE_NAME,
    token,
    cookieOptions(cookieSecure, cookieSameSite),
  )
}

function authRateLimit(limit) {
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    limit,
    standardHeaders: true,
    legacyHeaders: false,
    handler(req, res) {
      res.status(429).json({
        error: {
          code: 'RATE_LIMITED',
          message: 'Too many authentication attempts. Try again later.',
        },
      })
    },
  })
}

export function createAuthRouter({
  UserModel = User,
  jwtSecret = env.jwtSecret,
  cookieSecure = env.cookieSecure,
  cookieSameSite = env.cookieSameSite,
} = {}) {
  const router = Router()
  const requireAuth = createRequireAuth({ UserModel, jwtSecret })

  router.post('/register', authRateLimit(5), async (req, res) => {
    assertJwtSecret(jwtSecret)
    const { name, email, password } = parseBody(registerSchema, req.body)
    const passwordHash = await hashPassword(password)

    let user
    try {
      user = await UserModel.create({ name, email, passwordHash })
    } catch (error) {
      if (error.code === 11000 && error.keyPattern?.email) {
        throw new HttpError(409, 'EMAIL_ALREADY_REGISTERED', 'Email is already registered')
      }
      throw error
    }

    setSessionCookie(res, user, jwtSecret, cookieSecure, cookieSameSite)
    res.status(201).json({ user: publicUser(user) })
  })

  router.post('/login', authRateLimit(10), async (req, res) => {
    assertJwtSecret(jwtSecret)
    const { email, password } = parseBody(loginSchema, req.body)
    const user = await UserModel.findOne({ email }).select('+passwordHash')
    const passwordMatches =
      user && (await verifyPassword(password, user.passwordHash))

    if (!passwordMatches) {
      throw new HttpError(401, 'INVALID_CREDENTIALS', 'Invalid email or password')
    }

    setSessionCookie(res, user, jwtSecret, cookieSecure, cookieSameSite)
    res.status(200).json({ user: publicUser(user) })
  })

  router.post('/logout', (req, res) => {
    res.clearCookie(AUTH_COOKIE_NAME, {
      httpOnly: true,
      secure: cookieSecure,
      sameSite: cookieSameSite,
      path: '/api',
    })
    res.status(200).json({ success: true })
  })

  router.get('/me', requireAuth, (req, res) => {
    res.status(200).json({ user: publicUser(req.authUser) })
  })

  return router
}
