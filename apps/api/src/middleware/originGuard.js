import { env } from '../config/env.js'
import { HttpError } from '../errors/HttpError.js'

export function createOriginGuard({ allowedOrigins = env.allowedOrigins } = {}) {
  const allowedOriginSet = new Set(allowedOrigins)
  const allowedMethods = new Set(['GET', 'HEAD', 'OPTIONS'])

  return (req, res, next) => {
    if (allowedMethods.has(req.method)) {
      return next()
    }

    const origin = req.headers.origin
    if (!origin) {
      return next(new HttpError(403, 'ORIGIN_REQUIRED', 'Origin header required'))
    }

    if (!allowedOriginSet.has(origin)) {
      return next(new HttpError(403, 'ORIGIN_NOT_ALLOWED', 'Origin not allowed'))
    }

    next()
  }
}
