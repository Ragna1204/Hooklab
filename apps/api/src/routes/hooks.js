import { Router } from 'express'
import { HttpError } from '../errors/HttpError.js'
import { Endpoint } from '../models/Endpoint.js'
import { WebhookRequest } from '../models/WebhookRequest.js'

const ENDPOINT_ID_PATTERN = /^[A-Za-z0-9_-]{43}$/
const REDACTED_VALUE = '[REDACTED]'
const SENSITIVE_HEADER_PATTERN = /(authorization|cookie|api[-_]?key|token|signature)/i

function webhookEndpointNotFound() {
  return new HttpError(404, 'WEBHOOK_ENDPOINT_NOT_FOUND', 'Webhook endpoint not found')
}

function isCanonicalEndpointId(endpointId) {
  if (!ENDPOINT_ID_PATTERN.test(endpointId)) return false

  const decoded = Buffer.from(endpointId, 'base64url')
  return decoded.length === 32 && decoded.toString('base64url') === endpointId
}

function redactHeaders(headers) {
  return Object.fromEntries(
    Object.entries(headers).map(([name, value]) => [
      name,
      SENSITIVE_HEADER_PATTERN.test(name)
        ? REDACTED_VALUE
        : Array.isArray(value)
          ? value.join(', ')
          : value,
    ]),
  )
}

export function createWebhookRouter({
  EndpointModel = Endpoint,
  WebhookRequestModel = WebhookRequest,
} = {}) {
  const router = Router()

  router.all('/:endpointId', async (req, res) => {
    if (!isCanonicalEndpointId(req.params.endpointId)) {
      throw webhookEndpointNotFound()
    }

    const endpoint = await EndpointModel.findOne({
      endpointId: req.params.endpointId,
      active: true,
      deletedAt: null,
    })
    if (!endpoint) throw webhookEndpointNotFound()

    const rawBody = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0)
    await WebhookRequestModel.create({
      endpointRef: endpoint._id,
      method: req.method,
      originalUrl: req.originalUrl,
      query: Object.fromEntries(Object.entries(req.query)),
      redactedHeaders: redactHeaders(req.headers),
      rawBody,
      bodyByteLength: rawBody.length,
      contentType: req.get('content-type') || null,
      receivedAt: new Date(),
    })

    res.status(202).json({ received: true })
  })

  return router
}
