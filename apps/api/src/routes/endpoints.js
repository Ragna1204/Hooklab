import { Router } from 'express'
import { env } from '../config/env.js'
import { HttpError } from '../errors/HttpError.js'
import { createOriginGuard } from '../middleware/originGuard.js'
import { createRequireAuth } from '../middleware/requireAuth.js'
import { Endpoint } from '../models/Endpoint.js'
import { createEndpointSchema, endpointIdSchema, updateEndpointSchema } from '../validation/endpointSchemas.js'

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

function parseEndpointId(id) {
  const result = endpointIdSchema.safeParse(id)
  if (!result.success) {
    throw new HttpError(400, 'VALIDATION_ERROR', 'Endpoint id is invalid')
  }
  return result.data
}

function publicEndpoint(endpoint, publicWebhookBaseUrl) {
  const publicOrigin = publicWebhookBaseUrl.replace(/\/+$/, '')
  return {
    id: String(endpoint._id),
    name: endpoint.name,
    endpointId: endpoint.endpointId,
    active: endpoint.active,
    webhookUrl: `${publicOrigin}/api/hooks/${endpoint.endpointId}`,
    deletedAt: endpoint.deletedAt,
    createdAt: endpoint.createdAt,
    updatedAt: endpoint.updatedAt,
  }
}

function notFound() {
  return new HttpError(404, 'ENDPOINT_NOT_FOUND', 'Endpoint not found')
}

export function createEndpointsRouter({
  EndpointModel = Endpoint,
  UserModel,
  jwtSecret = env.jwtSecret,
  allowedOrigins = env.allowedOrigins,
  publicWebhookBaseUrl = env.publicWebhookBaseUrl,
} = {}) {
  const router = Router()
  router.use(createRequireAuth({ UserModel, jwtSecret }))
  router.use(createOriginGuard({ allowedOrigins }))

  router.get('/', async (req, res) => {
    const endpoints = await EndpointModel.find({
      ownerId: req.authUser._id,
      active: true,
      deletedAt: null,
    })
    res.status(200).json({
      endpoints: endpoints.map((endpoint) =>
        publicEndpoint(endpoint, publicWebhookBaseUrl),
      ),
    })
  })

  router.post('/', async (req, res) => {
    const { name } = parseBody(createEndpointSchema, req.body)
    const endpoint = await EndpointModel.create({
      ownerId: req.authUser._id,
      name,
    })
    res.status(201).json({
      endpoint: publicEndpoint(endpoint, publicWebhookBaseUrl),
    })
  })

  router.get('/:id', async (req, res) => {
    const id = parseEndpointId(req.params.id)
    const endpoint = await EndpointModel.findOne({
      _id: id,
      ownerId: req.authUser._id,
      deletedAt: null,
    })
    if (!endpoint) throw notFound()

    res.status(200).json({
      endpoint: publicEndpoint(endpoint, publicWebhookBaseUrl),
    })
  })

  router.patch('/:id', async (req, res) => {
    const id = parseEndpointId(req.params.id)
    const updates = parseBody(updateEndpointSchema, req.body)
    const endpoint = await EndpointModel.findOneAndUpdate(
      {
        _id: id,
        ownerId: req.authUser._id,
        deletedAt: null,
      },
      { $set: updates },
      { new: true, runValidators: true },
    )
    if (!endpoint) throw notFound()

    res.status(200).json({
      endpoint: publicEndpoint(endpoint, publicWebhookBaseUrl),
    })
  })

  router.delete('/:id', async (req, res) => {
    const id = parseEndpointId(req.params.id)
    const endpoint = await EndpointModel.findOneAndUpdate(
      {
        _id: id,
        ownerId: req.authUser._id,
        deletedAt: null,
      },
      { $set: { deletedAt: new Date() } },
      { new: true },
    )
    if (!endpoint) throw notFound()

    res.status(200).json({
      endpoint: publicEndpoint(endpoint, publicWebhookBaseUrl),
    })
  })

  return router
}
