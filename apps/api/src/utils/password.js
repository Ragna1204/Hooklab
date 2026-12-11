import bcrypt from 'bcryptjs'

const SALT_ROUNDS = 12
const MAX_PASSWORD_BYTES = 72

function assertPassword(password) {
  if (typeof password !== 'string') {
    throw new TypeError('Password must be a string')
  }
  if (Buffer.byteLength(password, 'utf8') > MAX_PASSWORD_BYTES) {
    throw new RangeError(`Password must be ${MAX_PASSWORD_BYTES} bytes or fewer`)
  }
}

export async function hashPassword(password) {
  assertPassword(password)
  return bcrypt.hash(password, SALT_ROUNDS)
}

export async function verifyPassword(password, passwordHash) {
  if (
    typeof password !== 'string' ||
    Buffer.byteLength(password, 'utf8') > MAX_PASSWORD_BYTES ||
    typeof passwordHash !== 'string'
  ) {
    return false
  }
  return bcrypt.compare(password, passwordHash)
}
