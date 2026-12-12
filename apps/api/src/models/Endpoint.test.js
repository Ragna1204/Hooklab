import assert from 'node:assert/strict'
import { Buffer } from 'node:buffer'
import test from 'node:test'
import { Endpoint } from './Endpoint.js'

test('Endpoint generates unique 32-byte base64url IDs and declares a unique index', () => {
  const first = new Endpoint({ ownerId: '507f1f77bcf86cd799439011', name: 'Orders' })
  const second = new Endpoint({ ownerId: '507f1f77bcf86cd799439012', name: 'Billing' })

  assert.match(first.endpointId, /^[A-Za-z0-9_-]{43}$/)
  assert.equal(Buffer.from(first.endpointId, 'base64url').byteLength, 32)
  assert.notEqual(first.endpointId, second.endpointId)
  assert.ok(Endpoint.schema.indexes().some(([index, options]) => (
    index.endpointId === 1 && options.unique === true
  )))
})

test('Endpoint requires an owner and name and initializes active deletion state', async () => {
  const endpoint = new Endpoint({
    ownerId: '507f1f77bcf86cd799439011',
    name: '  Orders  ',
  })

  assert.equal(endpoint.name, 'Orders')
  assert.equal(endpoint.active, true)
  assert.equal(endpoint.deletedAt, null)
  await assert.doesNotReject(endpoint.validate())

  const invalid = new Endpoint()
  await assert.rejects(invalid.validate(), (error) => {
    assert.ok(error.errors.ownerId)
    assert.ok(error.errors.name)
    return true
  })
})
