import cookieParser from 'cookie-parser'
import cors from 'cors'
import express from 'express'
import helmet from 'helmet'
import { env } from './config/env.js'
import { errorHandler } from './middleware/errorHandler.js'
import { createOriginGuard } from './middleware/originGuard.js'
import { createAuthRouter } from './routes/auth.js'
import { createEndpointsRouter } from './routes/endpoints.js'
import { healthRouter } from './routes/health.js'
import { Endpoint } from './models/Endpoint.js'
import { User } from './models/User.js'
import { WebhookRequest } from './models/WebhookRequest.js'
import { createWebhookRouter } from './routes/hooks.js'

export function createApp({
  UserModel = User,
  EndpointModel = Endpoint,
  WebhookRequestModel = WebhookRequest,
  jwtSecret = env.jwtSecret,
  cookieSecure = env.cookieSecure,
  cookieSameSite = env.cookieSameSite,
  allowedOrigins = env.allowedOrigins,
  publicWebhookBaseUrl = env.publicWebhookBaseUrl,
  webhookBodyLimit = env.webhookBodyLimit,
} = {}) {
  const app = express()

  app.disable('x-powered-by')
  app.use(helmet())
  app.use(
    '/api/hooks',
    express.raw({ type: () => true, limit: webhookBodyLimit, inflate: false }),
    createWebhookRouter({ EndpointModel, WebhookRequestModel }),
  )
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || allowedOrigins.includes(origin)) {
          callback(null, true)
          return
        }
        const error = new Error('Origin not allowed')
        error.statusCode = 403
        error.code = 'ORIGIN_NOT_ALLOWED'
        callback(error)
      },
      credentials: true,
    }),
  )
  app.use(express.json({ limit: '1mb' }))
  app.use(cookieParser())

  app.use(
    '/api/auth',
    createOriginGuard({ allowedOrigins }),
  )
  app.use(
    '/api/auth',
    createAuthRouter({
      UserModel,
      jwtSecret,
      cookieSecure,
      cookieSameSite,
    }),
  )
  app.use(
    '/api/endpoints',
    createEndpointsRouter({
      EndpointModel,
      WebhookRequestModel,
      UserModel,
      jwtSecret,
      allowedOrigins,
      publicWebhookBaseUrl,
    }),
  )
  app.use('/api/health', healthRouter)

  app.use(errorHandler)

  return app
}
