import assert from 'node:assert/strict'
import test from 'node:test'
import { loginSchema, registerSchema } from './authSchemas.js'

test('registration schema trims fields and normalizes email', () => {
  const result = registerSchema.safeParse({
    name: ' Ada Lovelace ',
    email: '  ADA@Example.COM ',
    password: 'a-secure-password',
  })

  assert.equal(result.success, true)
  assert.deepEqual(result.data, {
    name: 'Ada Lovelace',
    email: 'ada@example.com',
    password: 'a-secure-password',
  })
})

test('registration schema reports field validation issues', () => {
  const result = registerSchema.safeParse({
    name: ' ',
    email: 'not-an-email',
    password: 'short',
  })

  assert.equal(result.success, false)
  assert.deepEqual(
    new Set(result.error.issues.map((issue) => issue.path[0])),
    new Set(['name', 'email', 'password']),
  )
})

test('login schema normalizes email and rejects passwords over bcrypt byte limit', () => {
  const valid = loginSchema.safeParse({
    email: 'USER@Example.COM',
    password: 'valid-password',
  })
  const tooLong = loginSchema.safeParse({
    email: 'user@example.com',
    password: 'é'.repeat(37),
  })

  assert.equal(valid.success, true)
  assert.equal(valid.data.email, 'user@example.com')
  assert.equal(tooLong.success, false)
  assert.equal(tooLong.error.issues[0].path[0], 'password')
})
