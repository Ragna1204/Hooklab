import assert from 'node:assert/strict'
import test from 'node:test'
import { User } from './User.js'

test('User normalizes email and declares a unique email index', () => {
  const user = new User({
    name: 'Ada',
    email: '  ADA@Example.COM ',
    passwordHash: 'bcrypt-hash',
  })

  assert.equal(user.email, 'ada@example.com')
  assert.ok(User.schema.indexes().some(([index, options]) => (
    index.email === 1 && options.unique === true
  )))
})

test('User schema validates required fields, email and display name', async () => {
  const invalid = new User({
    name: ' ',
    email: 'not-an-email',
  })

  await assert.rejects(invalid.validate(), (error) => {
    assert.ok(error.errors.name)
    assert.ok(error.errors.email)
    assert.ok(error.errors.passwordHash)
    return true
  })
})

test('passwordHash is excluded by default and omitted from serialized objects', async () => {
  const user = new User({
    name: 'Ada',
    email: 'ada@example.com',
    passwordHash: 'sensitive-hash',
  })

  assert.equal(User.schema.path('passwordHash').options.select, false)
  assert.equal(Object.hasOwn(user.toJSON(), 'passwordHash'), false)
  assert.equal(Object.hasOwn(user.toObject(), 'passwordHash'), false)
  assert.equal(JSON.stringify(user).includes('sensitive-hash'), false)
})
