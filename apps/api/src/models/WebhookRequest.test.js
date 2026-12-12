import assert from 'node:assert/strict'
import { Buffer } from 'node:buffer'
import test from 'node:test'
import { WebhookRequest } from './WebhookRequest.js'

function createRequest(values = {}) {
  return new WebhookRequest({
    endpointRef: '507f1f77bcf86cd799439011',
    method: 'post',
    originalUrl: '/api/hooks/example?event=created',
    query: { event: 'created' },
    redactedHeaders: {
      authorization: '[REDACTED]',
      'content-type': 'application/json',
    },
    rawBody: Buffer.from('{"id":"evt_1"}'),
    bodyByteLength: 14,
    contentType: 'application/json',
    ...values,
  })
}

test('WebhookRequest stores captured request metadata with a binary body', async () => {
  const request = createRequest()

  assert.equal(request.endpointRef.toString(), '507f1f77bcf86cd799439011')
  assert.equal(request.method, 'POST')
  assert.equal(request.originalUrl, '/api/hooks/example?event=created')
  assert.deepEqual(request.query, { event: 'created' })
  assert.equal(request.redactedHeaders.get('authorization'), '[REDACTED]')
  assert.equal(request.redactedHeaders.get('content-type'), 'application/json')
  assert.ok(Buffer.isBuffer(request.rawBody))
  assert.equal(
    Buffer.compare(request.rawBody, Buffer.from('{"id":"evt_1"}')),
    0,
  )
  assert.equal(request.bodyByteLength, request.rawBody.byteLength)
  assert.equal(request.contentType, 'application/json')
  assert.ok(request.receivedAt instanceof Date)
  await assert.doesNotReject(request.validate())
})

test('WebhookRequest requires core capture fields and validates byte length', async () => {
  const request = new WebhookRequest()

  await assert.rejects(request.validate(), (error) => {
    assert.ok(error.errors.endpointRef)
    assert.ok(error.errors.method)
    assert.ok(error.errors.originalUrl)
    assert.ok(error.errors.rawBody)
    assert.ok(error.errors.bodyByteLength)
    return true
  })

  const invalidLength = createRequest({ bodyByteLength: 13 })
  await assert.rejects(invalidLength.validate(), (error) => {
    assert.ok(error.errors.bodyByteLength)
    return true
  })
})

test('WebhookRequest rejects blank methods and original URLs after trimming', async () => {
  const blankMethod = createRequest({ method: '   ' })
  await assert.rejects(blankMethod.validate(), (error) => {
    assert.ok(error.errors.method)
    return true
  })

  const blankOriginalUrl = createRequest({ originalUrl: '   ' })
  await assert.rejects(blankOriginalUrl.validate(), (error) => {
    assert.ok(error.errors.originalUrl)
    return true
  })
})

test('WebhookRequest declares an endpoint history index without duplicating public endpoint IDs', () => {
  const endpointRef = WebhookRequest.schema.path('endpointRef')

  assert.equal(endpointRef.options.ref, 'Endpoint')
  assert.equal(endpointRef.options.immutable, true)
  assert.equal(WebhookRequest.schema.options.timestamps, true)
  assert.ok(WebhookRequest.schema.indexes().some(([index]) => (
    index.endpointRef === 1 && index.createdAt === -1
  )))
  assert.equal(WebhookRequest.schema.path('endpointId'), undefined)
  assert.equal(WebhookRequest.schema.path('headers'), undefined)
})
