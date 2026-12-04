import bcrypt from 'bcryptjs'
import { AppError } from '../../core/errors.js'
import { signToken } from '../../core/jwt.js'
import { prisma } from '../../core/prisma.js'

export const hashCost = 10
const dummyHash = bcrypt.hashSync('', hashCost)
export const publicFields = { id: true, email: true, name: true, role: true, createdAt: true }

export function sessionFor(user) {
  return { token: signToken({ id: user.id, role: user.role }), user }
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
