import bcrypt from 'bcryptjs'
import { Prisma } from '../../../generated/prisma/client.ts'
import { AppError } from '../../core/errors.js'
import { signToken } from '../../core/jwt.js'
import { prisma } from '../../core/prisma.js'

const hashCost = 10
const dummyHash = bcrypt.hashSync('', hashCost)
const publicFields = { id: true, email: true, name: true, role: true, createdAt: true }

function sessionFor(user) {
  return { token: signToken({ id: user.id, role: user.role }), user }
}

export async function register({ email, name, password }) {
  const passwordHash = await bcrypt.hash(password, hashCost)
  try {
    const user = await prisma.user.create({
      data: { email, name, passwordHash, role: 'USER' },
      select: publicFields,
    })
    return sessionFor(user)
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
      throw new AppError(409, 'This email is already registered.', undefined, 'EMAIL_TAKEN')
    }
    throw err
  }
}

export async function login({ email, password }) {
  const record = await prisma.user.findUnique({
    where: { email },
    select: { ...publicFields, passwordHash: true },
  })
  const { passwordHash, ...user } = record ?? {}
  const matches = await bcrypt.compare(password, passwordHash ?? dummyHash)
  if (!record || !matches) {
    throw new AppError(401, 'Invalid email or password.', undefined, 'INVALID_CREDENTIALS')
  }
  return sessionFor(user)
}

export async function getMe(id) {
  const user = await prisma.user.findUnique({ where: { id }, select: publicFields })
  if (!user) throw new AppError(401, 'This account is no longer available.')
  return user
}
