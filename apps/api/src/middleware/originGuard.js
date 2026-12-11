import { env } from '../config/env.js'

export function createOriginGuard() {
  const allowedOrigins = new Set(env.allowedOrigins)
  const allowedMethods = new Set(['GET', 'HEAD', 'OPTIONS'])

  return (req, res, next) => {
    if (allowedMethods.has(req.method)) {
      return next()
    }

    const origin = req.headers.origin
    if (!origin) {
      return res.status(403).json({
        error: 'Origin header required',
      })
    }

    if (!allowedOrigins.has(origin)) {
      return res.status(403).json({
        error: 'Origin not allowed',
      })
    }

    next()
  }
}
