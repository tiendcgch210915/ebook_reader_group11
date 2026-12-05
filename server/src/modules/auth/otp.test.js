import assert from 'node:assert/strict'
import { createHmac, randomUUID } from 'node:crypto'
import { once } from 'node:events'
import { after, before, test } from 'node:test'
import express from 'express'
import { config } from '../../core/config.js'
import { errorHandler } from '../../core/errorHandler.js'
import { verifyToken } from '../../core/jwt.js'
import { setMailerForTests } from '../../core/mailer.js'
import { prisma } from '../../core/prisma.js'
import router from './auth.routes.js'

const received = new Map()
const password = 'signup-test-password'
const timing = { expiresInSeconds: 600, resendInSeconds: 60 }
const userKeys = ['createdAt', 'email', 'id', 'name', 'role']
let listener
let baseUrl
let ip = 0

function captureMail({ to, subject, text }) {
  received.set(to, { subject, code: text.split('\n')[0] })
}

before(async () => {
  try {
    await prisma.pendingRegistration.count()
  } catch (error) {
    assert.fail(
      `Auth integration tests require PostgreSQL and the pending-registration migration (${error.code ?? error.name}).`,
    )
  }
  setMailerForTests(captureMail)
  const app = express()
  app.set('trust proxy', 'loopback')
  app.use(express.json())
  app.use('/api', router)
  app.use(errorHandler)
  listener = app.listen(0, '127.0.0.1')
  await once(listener, 'listening')
  baseUrl = `http://127.0.0.1:${listener.address().port}/api/auth`
})

after(async () => {
  setMailerForTests(undefined)
  if (listener?.listening) await new Promise((resolve) => listener.close(resolve))
  await prisma.$disconnect()
})

function signupTest(name, run) {
  test(name, async () => {
    const email = `otp-test-${randomUUID()}@example.test`
    const address = `198.51.100.${++ip}`
    async function post(path, body, expectedStatus, expectedCode) {
      const response = await fetch(`${baseUrl}/${path}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': address },
        body: JSON.stringify(body),
      })
      const json = await response.json()
      assert.equal(response.status, expectedStatus, `Unexpected status from ${path}`)
      if (expectedCode)
        assert.equal(json.code === expectedCode, true, `Unexpected error from ${path}`)
      return json
    }
    async function register(overrides = {}) {
      const result = await post(
        'register',
        { email, name: 'OTP Test', password, ...overrides },
        201,
      )
      assert.deepEqual(Object.keys(result).sort(), [
        'email',
        'expiresInSeconds',
        'pendingId',
        'resendInSeconds',
      ])
      assert.equal(result.email, email)
      assert.equal(result.expiresInSeconds, timing.expiresInSeconds)
      assert.equal(result.resendInSeconds, timing.resendInSeconds)
      return result.pendingId
    }
    try {
      await run({ email, post, register })
    } finally {
      received.delete(email)
      await prisma.pendingRegistration.deleteMany({ where: { email } })
      await prisma.user.deleteMany({ where: { email } })
    }
  })
}

function wrongCode(code) {
  return code === '000000' ? '000001' : '000000'
}

function allowResend(id) {
  return prisma.pendingRegistration.update({
    where: { id },
    data: { lastSentAt: new Date(Date.now() - 61_000) },
  })
}

signupTest(
  'register only stores a pending row and sends the localized code',
  async ({ email, post, register }) => {
    const id = await register({ email: email.toUpperCase(), language: 'en' })
    const pending = await prisma.pendingRegistration.findUnique({ where: { id } })
    const { code, subject } = received.get(email)
    assert.equal(await prisma.user.count({ where: { email } }), 0)
    assert.equal(pending.lang, 'en')
    assert.equal(/^\d{6}$/.test(code), true)
    assert.equal(subject === 'Ebook AI — your verification code', true)
    const expectedHash = createHmac('sha256', config.JWT_SECRET)
      .update(`email-otp:${id}:${code}`)
      .digest('hex')
    assert.equal(pending.codeHash === expectedHash, true)
    assert.equal(pending.codeHash === code, false)
    await post('login', { email, password }, 401, 'INVALID_CREDENTIALS')
  },
)

signupTest(
  'an existing email returns EMAIL_TAKEN and the seeded admin can still log in',
  async ({ post }) => {
    const email = 'admin1@demo.local'
    await post('register', { email, password, name: 'OTP Test' }, 409, 'EMAIL_TAKEN')
    const session = await post('login', { email, password: '123123' }, 200)
    assert.equal(session.user.role, 'ADMIN')
    assert.equal(typeof session.token, 'string')
  },
)

signupTest(
  'verification creates a login-shaped session and consumes every pending row for the email',
  async ({ email, post, register }) => {
    await register()
    const pendingId = await register({ language: 'unsupported' })
    const { code, subject } = received.get(email)
    assert.equal(subject === 'Ebook AI — mã xác thực của bạn', true)
    const session = await post('verify-email', { pendingId, code }, 200)
    assert.deepEqual(Object.keys(session).sort(), ['token', 'user'])
    assert.deepEqual(Object.keys(session.user).sort(), userKeys)
    assert.equal(session.user.email, email)
    assert.equal(session.user.role, 'USER')
    let claims
    try {
      claims = verifyToken(session.token)
    } catch {
      assert.fail('The session token could not be verified.')
    }
    assert.equal(claims.id, session.user.id)
    assert.equal(claims.role, 'USER')
    assert.equal(await prisma.pendingRegistration.count({ where: { email } }), 0)
    await post('verify-email', { pendingId, code }, 410, 'SIGNUP_EXPIRED')
    await post('login', { email, password }, 200)
  },
)

signupTest('the fifth wrong attempt burns the code', async ({ email, post, register }) => {
  const pendingId = await register()
  const { code } = received.get(email)
  const wrong = { pendingId, code: wrongCode(code) }
  for (let attempt = 0; attempt < 4; attempt++)
    await post('verify-email', wrong, 400, 'OTP_INVALID')
  await post('verify-email', wrong, 429, 'OTP_TOO_MANY_ATTEMPTS')
  await post('verify-email', { pendingId, code }, 429, 'OTP_TOO_MANY_ATTEMPTS')
  const pending = await prisma.pendingRegistration.findUnique({ where: { id: pendingId } })
  assert.equal(pending.attempts, 5)
})

signupTest(
  'parallel wrong attempts cannot claim more than five tries',
  async ({ email, post, register }) => {
    const pendingId = await register()
    const code = wrongCode(received.get(email).code)
    const replies = await Promise.all(
      Array.from({ length: 8 }, () =>
        fetch(`${baseUrl}/verify-email`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': '198.51.100.250' },
          body: JSON.stringify({ pendingId, code }),
        }),
      ),
    )
    assert.deepEqual(
      replies.map((reply) => reply.status).sort(),
      [400, 400, 400, 400, 429, 429, 429, 429],
    )
    await Promise.all(replies.map((reply) => reply.body.cancel()))
    await post(
      'verify-email',
      { pendingId, code: received.get(email).code },
      429,
      'OTP_TOO_MANY_ATTEMPTS',
    )
    const pending = await prisma.pendingRegistration.findUnique({ where: { id: pendingId } })
    assert.equal(pending.attempts, 5)
  },
)

signupTest(
  'code and signup expiration are checked before claiming an attempt',
  async ({ email, post, register }) => {
    const pendingId = await register()
    const { code } = received.get(email)
    await prisma.pendingRegistration.update({
      where: { id: pendingId },
      data: { codeExpiresAt: new Date(Date.now() - 1000) },
    })
    await post('verify-email', { pendingId, code }, 400, 'OTP_EXPIRED')
    const pending = await prisma.pendingRegistration.update({
      where: { id: pendingId },
      data: { createdAt: new Date(Date.now() - 3_601_000) },
    })
    assert.equal(pending.attempts, 0)
    await post('verify-email', { pendingId, code }, 410, 'SIGNUP_EXPIRED')
    await post('resend-otp', { pendingId }, 410, 'SIGNUP_EXPIRED')
    await register()
    assert.equal(await prisma.pendingRegistration.count({ where: { id: pendingId } }), 0)
  },
)

signupTest(
  'resend honors the cooldown and replaces the old code',
  async ({ email, post, register }) => {
    const pendingId = await register()
    const originalCode = received.get(email).code
    await post('resend-otp', { pendingId }, 429, 'OTP_COOLDOWN')
    await allowResend(pendingId)
    assert.deepEqual(await post('resend-otp', { pendingId }, 200), timing)
    const newCode = received.get(email).code
    assert.equal(newCode === originalCode, false)
    await post('verify-email', { pendingId, code: originalCode }, 400, 'OTP_INVALID')
    await post('verify-email', { pendingId, code: newCode }, 200)
  },
)

signupTest('the sixth email for a pending row is rate limited', async ({ post, register }) => {
  const pendingId = await register()
  for (let send = 1; send < 5; send++) {
    await allowResend(pendingId)
    await post('resend-otp', { pendingId }, 200)
  }
  await allowResend(pendingId)
  await post('resend-otp', { pendingId }, 429, 'RATE_LIMITED')
})

signupTest(
  'the sixth registration for an email within an hour is rate limited',
  async ({ email, post, register }) => {
    for (let registration = 0; registration < 5; registration++) await register()
    await post('register', { email, password, name: 'OTP Test' }, 429, 'RATE_LIMITED')
  },
)

signupTest(
  'an account created before verification returns EMAIL_TAKEN',
  async ({ email, post, register }) => {
    const pendingId = await register()
    const { passwordHash } = await prisma.pendingRegistration.findUnique({
      where: { id: pendingId },
    })
    await prisma.user.create({ data: { email, name: 'OTP Test', passwordHash } })
    await post('verify-email', { pendingId, code: received.get(email).code }, 409, 'EMAIL_TAKEN')
    assert.equal(await prisma.pendingRegistration.count({ where: { id: pendingId } }), 0)
  },
)

signupTest('an initial delivery failure removes the pending row', async ({ email, post }) => {
  setMailerForTests(() => {
    throw new Error('Simulated delivery failure')
  })
  try {
    await post('register', { email, password, name: 'OTP Test' }, 503, 'EMAIL_SEND_FAILED')
    assert.equal(await prisma.pendingRegistration.count({ where: { email } }), 0)
    assert.equal(await prisma.user.count({ where: { email } }), 0)
  } finally {
    setMailerForTests(captureMail)
  }
})
