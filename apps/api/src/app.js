import cookieParser from 'cookie-parser'
import cors from 'cors'
import express from 'express'
import helmet from 'helmet'
import { env } from './config/env.js'
import { createOriginGuard } from './middleware/originGuard.js'
import { healthRouter } from './routes/health.js'

export function createApp() {
  const app = express()

  app.disable('x-powered-by')
  app.use(helmet())
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || env.allowedOrigins.includes(origin)) {
          callback(null, true)
          return
        }
        callback(new Error('Origin not allowed'))
      },
      credentials: true,
    }),
  )
  app.use(express.json({ limit: '1mb' }))
  app.use(cookieParser())
  app.use(createOriginGuard())

  app.use('/api/health', healthRouter)

  app.use((err, req, res, next) => {
    if (res.headersSent) {
      next(err)
      return
    }

    res.status(err.status || 500).json({
      error: err.message || 'Internal server error',
    })
  })

  return app
}
