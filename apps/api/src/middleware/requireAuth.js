import jwt from 'jsonwebtoken'
import { HttpError } from '../errors/HttpError.js'

export const AUTH_COOKIE_NAME = 'hooklab_session'

export function createRequireAuth({ UserModel, jwtSecret }) {
  return async function requireAuth(req, res, next) {
    try {
      if (!jwtSecret || Buffer.byteLength(jwtSecret) < 32) {
        throw new HttpError(
          503,
          'AUTH_NOT_CONFIGURED',
          'Authentication is not configured',
        )
      }

      const token = req.cookies?.[AUTH_COOKIE_NAME]
      if (!token) {
        throw new HttpError(401, 'UNAUTHENTICATED', 'Authentication required')
      }

      let payload
      try {
        payload = jwt.verify(token, jwtSecret, {
          algorithms: ['HS256'],
          issuer: 'hooklab',
        })
      } catch {
        throw new HttpError(401, 'INVALID_SESSION', 'Session is invalid or expired')
      }

      if (typeof payload.sub !== 'string') {
        throw new HttpError(401, 'INVALID_SESSION', 'Session is invalid or expired')
      }

      const user = await UserModel.findById(payload.sub)
      if (!user) {
        throw new HttpError(401, 'INVALID_SESSION', 'Session is invalid or expired')
      }

      req.authUser = user
      next()
    } catch (error) {
      next(error)
    }
  }
}
