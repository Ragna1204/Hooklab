import { createApp } from './app.js'
import { connectDatabase, disconnectDatabase } from './config/database.js'
import { env } from './config/env.js'

async function start() {
  const app = createApp()

  let databaseStatus = 'not-configured'
  try {
    await connectDatabase(env.mongoUri)
    databaseStatus = 'connected'
  } catch (error) {
    databaseStatus = 'unavailable'
    console.error(`MongoDB unavailable: ${error.message}`)
  }

  const server = app.listen(env.port, () => {
    console.log(`HookLab API listening on port ${env.port}`)
    console.log(`MongoDB status: ${databaseStatus}`)
  })

  const shutdown = async (signal) => {
    console.log(`Received ${signal}; shutting down`)
    server.close(async () => {
      await disconnectDatabase()
      process.exit(0)
    })
  }

  process.once('SIGINT', () => shutdown('SIGINT'))
  process.once('SIGTERM', () => shutdown('SIGTERM'))
}

start().catch((error) => {
  console.error(error)
  process.exit(1)
})
