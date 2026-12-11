import assert from 'node:assert/strict'
import test from 'node:test'
import { hashPassword, verifyPassword } from './password.js'

test('hashPassword creates a non-plaintext bcrypt hash verifiable against the password', async () => {
  const password = 'correct horse battery staple'
  const hash = await hashPassword(password)

  assert.notEqual(hash, password)
  assert.match(hash, /^\$2[aby]\$/)
  assert.equal(await verifyPassword(password, hash), true)
  assert.equal(await verifyPassword('wrong password', hash), false)
})

test('password utility rejects bcrypt inputs longer than 72 UTF-8 bytes', async () => {
  const tooLong = 'é'.repeat(37)
  await assert.rejects(hashPassword(tooLong), RangeError)
  assert.equal(await verifyPassword(tooLong, '$2b$12$invalid'), false)
})
