import { OAuth2Client } from 'google-auth-library'
import { Prisma } from '../../../generated/prisma/client.ts'
import { config, socialProviders } from '../../core/config.js'
import { AppError } from '../../core/errors.js'
import { prisma } from '../../core/prisma.js'
import { publicFields, sessionFor } from './auth.service.js'

const GRAPH_URL = 'https://graph.facebook.com/v26.0'
const googleClient = new OAuth2Client()

const disabled = () =>
  new AppError(503, 'This sign-in method is not available.', undefined, 'SOCIAL_DISABLED')
const invalidSocial = () =>
  new AppError(401, 'Could not verify your sign-in.', undefined, 'SOCIAL_AUTH_FAILED')

// ID công khai cho client; null nghĩa là nhà cung cấp đó chưa được cấu hình.
export const providers = () => ({ ...socialProviders })

async function graph(path, params) {
  const res = await fetch(`${GRAPH_URL}${path}?${new URLSearchParams(params)}`, {
    signal: AbortSignal.timeout(8000),
  })
  if (!res.ok) throw new Error(`Graph API ${res.status}`)
  return res.json()
}

async function verifyFacebook(accessToken) {
  const appToken = `${config.FACEBOOK_APP_ID}|${config.FACEBOOK_APP_SECRET}`
  let debug, profile
  try {
    // Token phải còn hạn và được cấp cho ĐÚNG app này (chặn token của app khác).
    ;({ data: debug } = await graph('/debug_token', {
      input_token: accessToken,
      access_token: appToken,
    }))
    if (!debug?.is_valid || debug.app_id !== config.FACEBOOK_APP_ID) throw new Error('bad token')
    profile = await graph('/me', { fields: 'id,name,email', access_token: accessToken })
    if (!profile?.id || profile.id !== debug.user_id) throw new Error('user mismatch')
  } catch {
    throw invalidSocial()
  }
  if (!profile.email) {
    throw new AppError(
      422,
      'Facebook did not share an email address.',
      undefined,
      'FACEBOOK_NO_EMAIL',
    )
  }
  return { id: profile.id, email: profile.email, name: profile.name }
}

const displayName = (name, email) =>
  (name ?? '').trim().slice(0, 80) || email.split('@')[0].slice(0, 80)

async function findOrCreateUser(field, { id, email, name }) {
  const linked = await prisma.user.findUnique({ where: { [field]: id }, select: publicFields })
  if (linked) return linked

  const sameEmail = await prisma.user.findUnique({
    where: { email },
    select: { id: true, [field]: true },
  })
  if (!sameEmail) {
    return prisma.user.create({
      data: { email, name: displayName(name, email), [field]: id },
      select: publicFields,
    })
  }
  // Email đã có tài khoản: nối thêm nhà cung cấp này vào tài khoản đó (không tạo tài khoản mới).
  if (sameEmail[field]) {
    throw new AppError(409, 'This email is linked to another account.', undefined, 'SOCIAL_CONFLICT')
  }
  return prisma.user.update({
    where: { id: sameEmail.id },
    data: { [field]: id },
    select: publicFields,
  })
}

async function signIn(field, profile) {
  const data = { ...profile, email: profile.email.trim().toLowerCase() }
  try {
    return sessionFor(await findOrCreateUser(field, data))
  } catch (error) {
    // Hai yêu cầu đăng nhập lần đầu cùng lúc: bên đến sau đụng unique index → chạy lại một lần.
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      return sessionFor(await findOrCreateUser(field, data))
    }
    throw error
  }
}

export async function loginWithGoogle({ credential }) {
  if (!socialProviders.google) throw disabled()
  let payload
  try {
    const ticket = await googleClient.verifyIdToken({
      idToken: credential,
      audience: socialProviders.google,
    })
    payload = ticket.getPayload()
  } catch {
    throw invalidSocial()
  }
  if (!payload?.sub || !payload.email || payload.email_verified !== true) throw invalidSocial()
  return signIn('googleId', { id: payload.sub, email: payload.email, name: payload.name })
}

export async function loginWithFacebook({ accessToken }) {
  if (!socialProviders.facebook) throw disabled()
  return signIn('facebookId', await verifyFacebook(accessToken))
}