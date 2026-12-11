import mongoose from 'mongoose'

export async function connectDatabase(mongoUri) {
  if (!mongoUri) {
    throw new Error('MONGODB_URI is required')
  }

  await mongoose.connect(mongoUri, {
    serverSelectionTimeoutMS: 5000,
  })

  return mongoose.connection
}

export async function disconnectDatabase() {
  await mongoose.disconnect()
}
