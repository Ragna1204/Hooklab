import { Router } from 'express'
import { env } from '../config/env.js'
import { HttpError } from '../errors/HttpError.js'
import { createOriginGuard } from '../middleware/originGuard.js'
import { createRequireAuth } from '../middleware/requireAuth.js'
import { Endpoint } from '../models/Endpoint.js'
import { WebhookRequest } from '../models/WebhookRequest.js'
import { createEndpointSchema, endpointIdSchema, updateEndpointSchema } from '../validation/endpointSchemas.js'

const PUBLIC_ENDPOINT_ID_PATTERN = /^[A-Za-z0-9_-]{43}$/
const DEFAULT_PAGE = 1
const DEFAULT_LIMIT = 20
const MAX_LIMIT = 100
const HTTP_METHOD_PATTERN = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/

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

function parsePublicEndpointId(id) {
  if (!PUBLIC_ENDPOINT_ID_PATTERN.test(id)) return null

  const decoded = Buffer.from(id, 'base64url')
  return decoded.length === 32 && decoded.toString('base64url') === id ? id : null
}

function parsePositiveInteger(value, field, defaultValue, maximum) {
  if (value === undefined) return defaultValue
  if (typeof value !== 'string' || !/^[1-9]\d*$/.test(value)) {
    throw new HttpError(400, 'VALIDATION_ERROR', `${field} must be a positive integer`)
  }

  const number = Number(value)
  if (!Number.isSafeInteger(number)) {
    throw new HttpError(400, 'VALIDATION_ERROR', `${field} must be a positive integer`)
  }

  return maximum ? Math.min(number, maximum) : number
}

function parseMethod(value) {
  if (value === undefined) return null

  if (typeof value !== 'string' || !HTTP_METHOD_PATTERN.test(value)) {
    throw new HttpError(400, 'VALIDATION_ERROR', 'method must be a valid HTTP method')
  }

  return value.toUpperCase()
}

function parseDate(value, field) {
  if (value === undefined) return null

  if (typeof value !== 'string' || Number.isNaN(Date.parse(value))) {
    throw new HttpError(400, 'VALIDATION_ERROR', `${field} must be a valid date`)
  }

  // Date-only values are interpreted as UTC calendar-day boundaries.
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const date = new Date(`${value}T00:00:00.000Z`)

    // Reject impossible calendar dates such as 2026-02-30.
    if (date.toISOString().slice(0, 10) !== value) {
      throw new HttpError(400, 'VALIDATION_ERROR', `${field} must be a valid date`)
    }

    if (field === 'to') {
      date.setUTCHours(23, 59, 59, 999)
    }

    return date
  }

  return new Date(value)
}

function parseHistoryFilters(query) {
  const method = parseMethod(query.method)
  const from = parseDate(query.from, 'from')
  const to = parseDate(query.to, 'to')
  if (from && to && from > to) {
    throw new HttpError(400, 'VALIDATION_ERROR', 'from must be before or equal to to')
  }

  return { method, from, to }
}

function isRequestId(value) {
  return /^[a-f\d]{24}$/i.test(value)
}

function requestSummary(request) {
  return {
    id: String(request._id),
    method: request.method,
    originalUrl: request.originalUrl,
    query: request.query,
    redactedHeaders:
      request.redactedHeaders instanceof Map
        ? Object.fromEntries(request.redactedHeaders)
        : request.redactedHeaders,
    bodyByteLength: request.bodyByteLength,
    contentType: request.contentType,
    receivedAt: request.receivedAt,
    createdAt: request.createdAt,
  }
}

function requestDetails(request) {
  return {
    ...requestSummary(request),
    rawBody: {
      encoding: 'base64',
      data: Buffer.from(request.rawBody).toString('base64'),
    },
  }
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
  WebhookRequestModel = WebhookRequest,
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

  router.get('/:id/requests', async (req, res) => {
    const endpointId = parsePublicEndpointId(req.params.id)
    if (!endpointId) throw notFound()

    const endpoint = await EndpointModel.findOne({
      endpointId,
      ownerId: req.authUser._id,
      deletedAt: null,
    })
    if (!endpoint) throw notFound()

    const { method, from, to } = parseHistoryFilters(req.query)
    const page = parsePositiveInteger(req.query.page, 'page', DEFAULT_PAGE)
    const limit = parsePositiveInteger(
      req.query.limit,
      'limit',
      DEFAULT_LIMIT,
      MAX_LIMIT,
    )
    const filter = { endpointRef: endpoint._id }
    if (method) filter.method = method
    if (from || to) {
      filter.createdAt = {
        ...(from ? { $gte: from } : {}),
        ...(to ? { $lte: to } : {}),
      }
    }
    const [requests, total] = await Promise.all([
      WebhookRequestModel.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      WebhookRequestModel.countDocuments(filter),
    ])

    res.status(200).json({
      requests: requests.map(requestSummary),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    })
  })

  router.get('/:id/requests/:requestId', async (req, res) => {
    const endpointId = parsePublicEndpointId(req.params.id)
    if (!endpointId || !isRequestId(req.params.requestId)) throw notFound()

    const endpoint = await EndpointModel.findOne({
      endpointId,
      ownerId: req.authUser._id,
      deletedAt: null,
    })
    if (!endpoint) throw notFound()

    const request = await WebhookRequestModel.findOne({
      _id: req.params.requestId,
      endpointRef: endpoint._id,
    })
    if (!request) throw notFound()

    res.status(200).json({ request: requestDetails(request) })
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
