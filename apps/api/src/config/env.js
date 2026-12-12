import 'dotenv/config'

function readOrigins() {
  return [process.env.CLIENT_URL, process.env.ALLOWED_ORIGINS]
    .filter(Boolean)
    .flatMap((value) => value.split(','))
    .map((value) => value.trim())
    .filter(Boolean)
}

function readWebhookBodyLimit() {
  const value = process.env.WEBHOOK_BODY_LIMIT || '1mb'
  const match = /^(\d+)\s*(b|kb|mb|gb)?$/i.exec(value.trim())

  if (!match || Number(match[1]) < 1) {
    throw new Error('WEBHOOK_BODY_LIMIT must be a positive size such as 1mb')
  }

  const multipliers = {
    b: 1,
    kb: 1024,
    mb: 1024 ** 2,
    gb: 1024 ** 3,
  }
  const bytes = Number(match[1]) * multipliers[match[2]?.toLowerCase() || 'b']

  if (!Number.isSafeInteger(bytes)) {
    throw new Error('WEBHOOK_BODY_LIMIT is too large')
  }

  return bytes
}

export const env = Object.freeze({
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT || 5000),
  mongoUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/hooklab',
  jwtSecret: process.env.JWT_SECRET || '',
  publicWebhookBaseUrl:
    process.env.PUBLIC_WEBHOOK_BASE_URL || 'http://localhost:5000',
  webhookBodyLimit: readWebhookBodyLimit(),
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  allowedOrigins: readOrigins(),
  cookieSecure:
    process.env.COOKIE_SECURE === 'true' || process.env.NODE_ENV === 'production',
  cookieSameSite: process.env.COOKIE_SAME_SITE || 'lax',
})
