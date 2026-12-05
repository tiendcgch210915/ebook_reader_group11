import { createHmac, randomInt, randomUUID, timingSafeEqual } from 'node:crypto'
import bcrypt from 'bcryptjs'
import { Prisma } from '../../../generated/prisma/client.ts'
import { config } from '../../core/config.js'
import { AppError } from '../../core/errors.js'
import { prisma } from '../../core/prisma.js'
import { hashCost, publicFields, sessionFor } from './auth.service.js'
import { sendVerificationCode } from './otp.mail.js'

const expiresInSeconds = 600
const resendInSeconds = 60
const pendingLifetimeMs = 60 * 60_000
const maxAttempts = 5
const maxSends = 5
const maxRegistrations = 5
const transactionOptions = { timeout: 15_000 }
const timing = { expiresInSeconds, resendInSeconds }

const emailTaken = () =>
  new AppError(409, 'This email is already registered.', undefined, 'EMAIL_TAKEN')
const signupExpired = () =>
  new AppError(410, 'This registration has expired. Register again.', undefined, 'SIGNUP_EXPIRED')
const otpExpired = () =>
  new AppError(400, 'This code has expired. Request a new one.', undefined, 'OTP_EXPIRED')
const invalidOtp = () =>
  new AppError(400, 'This verification code is incorrect.', undefined, 'OTP_INVALID')
const tooManyAttempts = () =>
  new AppError(
    429,
    'Too many incorrect codes. Request a new one.',
    undefined,
    'OTP_TOO_MANY_ATTEMPTS',
  )

function hashCode(id, code) {
  return createHmac('sha256', config.JWT_SECRET).update(`email-otp:${id}:${code}`).digest()
}

function generateCode(id, previousHash) {
  let code, codeHash
  do {
    code = randomInt(1_000_000).toString().padStart(6, '0')
    codeHash = hashCode(id, code).toString('hex')
  } while (codeHash === previousHash)
  return { code, codeHash }
}

function codeDates(now) {
  return { lastSentAt: new Date(now), codeExpiresAt: new Date(now + expiresInSeconds * 1000) }
}

async function deliver(pending, code) {
  try {
    await sendVerificationCode(pending, code)
  } catch {
    throw new AppError(
      503,
      'The verification email could not be sent.',
      undefined,
      'EMAIL_SEND_FAILED',
    )
  }
}

async function withEmailLock(email, action) {
  return prisma.$transaction(async (tx) => {
    // Serialize the hourly signup limit, account creation and code rotation for this email.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${email}::text, 0))`
    return action(tx)
  }, transactionOptions)
}

async function getPending(db, id) {
  const pending = await db.pendingRegistration.findUnique({ where: { id } })
  if (!pending || pending.createdAt.getTime() <= Date.now() - pendingLifetimeMs)
    throw signupExpired()
  return pending
}

export async function register({ email, name, password, language }) {
  await prisma.pendingRegistration.deleteMany({
    where: { createdAt: { lt: new Date(Date.now() - pendingLifetimeMs) } },
  })

  const id = randomUUID()
  const { code, codeHash } = generateCode(id)
  const pending = await withEmailLock(email, async (tx) => {
    const user = await tx.user.findUnique({ where: { email }, select: { id: true } })
    if (user) throw emailTaken()
    const recent = await tx.pendingRegistration.count({
      where: { email, createdAt: { gt: new Date(Date.now() - pendingLifetimeMs) } },
    })
    if (recent >= maxRegistrations)
      throw new AppError(429, 'Too many registrations. Please try again later.')
    const passwordHash = await bcrypt.hash(password, hashCost)
    return tx.pendingRegistration.create({
      data: { id, email, name, passwordHash, lang: language, codeHash, ...codeDates(Date.now()) },
      select: { id: true, email: true, lang: true },
    })
  })
  try {
    await deliver(pending, code)
  } catch (error) {
    await prisma.pendingRegistration.deleteMany({ where: { id } })
    throw error
  }
  return { pendingId: pending.id, email: pending.email, ...timing }
}

export async function verifyEmail({ pendingId, code }) {
  const { pending, attempts } = await prisma.$transaction(async (tx) => {
    const pending = await getPending(tx, pendingId)
    if (pending.codeExpiresAt.getTime() <= Date.now()) throw otpExpired()

    const { count } = await tx.pendingRegistration.updateMany({
      where: { id: pendingId, sendCount: pending.sendCount, attempts: { lt: maxAttempts } },
      data: { attempts: { increment: 1 } },
    })
    if (!count) throw tooManyAttempts()

    // The update holds the row lock, so this is this request's attempt number.
    const claimed = await tx.pendingRegistration.findUnique({
      where: { id: pendingId },
      select: { attempts: true },
    })
    return { pending, attempts: claimed.attempts }
  }, transactionOptions)

  if (!timingSafeEqual(hashCode(pendingId, code), Buffer.from(pending.codeHash, 'hex'))) {
    throw attempts === maxAttempts ? tooManyAttempts() : invalidOtp()
  }

  try {
    const user = await withEmailLock(pending.email, async (tx) => {
      const existing = await tx.user.findUnique({
        where: { email: pending.email },
        select: { id: true },
      })
      if (existing) {
        await tx.pendingRegistration.deleteMany({ where: { id: pendingId } })
        return null
      }
      const current = await getPending(tx, pendingId)
      if (current.codeExpiresAt.getTime() <= Date.now()) throw otpExpired()
      if (current.sendCount !== pending.sendCount) throw invalidOtp()

      const { email, name, passwordHash } = pending
      const created = await tx.user.create({
        data: { email, name, passwordHash, role: 'USER' },
        select: publicFields,
      })
      await tx.pendingRegistration.deleteMany({ where: { email } })
      return created
    })
    if (!user) throw emailTaken()
    return sessionFor(user)
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      await prisma.pendingRegistration.deleteMany({ where: { id: pendingId } })
      throw emailTaken()
    }
    throw error
  }
}

export async function resendOtp({ pendingId }) {
  const { email } = await getPending(prisma, pendingId)
  return withEmailLock(email, async (tx) => {
    const pending = await getPending(tx, pendingId)
    const now = Date.now()
    if (now - pending.lastSentAt.getTime() < resendInSeconds * 1000) {
      throw new AppError(
        429,
        'Please wait before requesting another code.',
        undefined,
        'OTP_COOLDOWN',
      )
    }
    if (pending.sendCount >= maxSends) throw new AppError(429, 'Too many codes have been sent.')

    const { code, codeHash } = generateCode(pendingId, pending.codeHash)
    await tx.pendingRegistration.update({
      where: { id: pendingId },
      data: { codeHash, ...codeDates(now), attempts: 0, sendCount: { increment: 1 } },
    })
    await deliver(pending, code)
    return timing
  })
}
