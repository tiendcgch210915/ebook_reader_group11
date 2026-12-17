import { z } from 'zod'

const email = z.string().trim().toLowerCase().max(254).pipe(z.email())

export const registerSchema = z.object({
  email: z
    .string({ error: 'auth:validation.emailInvalid' })
    .trim()
    .toLowerCase()
    .max(254, 'auth:validation.emailTooLong')
    .pipe(z.email({ error: 'auth:validation.emailInvalid' })),
  password: z
    .string({ error: 'auth:validation.passwordRequired' })
    .min(8, 'auth:validation.passwordTooShort')
    .max(72, 'auth:validation.passwordTooLong'),
  name: z
    .string({ error: 'auth:validation.nameRequired' })
    .trim()
    .min(1, 'auth:validation.nameRequired')
    .max(80, 'auth:validation.nameTooLong'),
  language: z.enum(['en', 'vi']).catch('vi'),
})

const pendingId = z.uuid({ error: 'auth:validation.pendingIdInvalid' })

export const verifyEmailSchema = z.object({
  pendingId,
  code: z
    .string({ error: 'auth:validation.codeInvalid' })
    .regex(/^\d{6}$/, 'auth:validation.codeInvalid'),
})

export const resendOtpSchema = z.object({ pendingId })

export const loginSchema = z.object({
  email,
  password: z.string().min(1).max(72),
})

export const googleLoginSchema = z.object({ credential: z.string().min(20).max(4096) })

export const facebookLoginSchema = z.object({ accessToken: z.string().min(10).max(2048) })