import { Router } from 'express'
import mongoose from 'mongoose'

export const healthRouter = Router()

healthRouter.get('/', (req, res) => {
  res.status(200).json({
    status: 'ok',
    service: 'hooklab-api',
    environment: process.env.NODE_ENV || 'development',
    timestamp: new Date().toISOString(),
  })
})

healthRouter.get('/database', (req, res) => {
  const databaseStates = {
    0: 'disconnected',
    1: 'connected',
    2: 'connecting',
    3: 'disconnecting',
  }

  res.status(200).json({
    status: databaseStates[mongoose.connection.readyState] || 'unknown',
    readyState: mongoose.connection.readyState,
  })
})
