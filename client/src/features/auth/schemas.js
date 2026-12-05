import { z } from 'zod'

const email = z
  .string({ error: 'auth:validation.emailInvalid' })
  .trim()
  .toLowerCase()
  .max(254, 'auth:validation.emailTooLong')
  .pipe(z.email({ error: 'auth:validation.emailInvalid' }))
const password = z
  .string({ error: 'auth:validation.passwordRequired' })
  .max(72, 'auth:validation.passwordTooLong')

export const loginSchema = z.object({
  email,
  password: password.min(1, 'auth:validation.passwordRequired'),
})

export const verifyEmailSchema = z.object({
  code: z.string().regex(/^\d{6}$/, 'auth:validation.codeInvalid'),
})

export const registerSchema = z
  .object({
    email,
    password: password.min(8, 'auth:validation.passwordTooShort'),
    name: z
      .string({ error: 'auth:validation.nameRequired' })
      .trim()
      .min(1, 'auth:validation.nameRequired')
      .max(80, 'auth:validation.nameTooLong'),
    confirmPassword: z
      .string({ error: 'auth:validation.confirmRequired' })
      .min(1, 'auth:validation.confirmRequired'),
  })
  .refine((values) => values.confirmPassword === values.password, {
    path: ['confirmPassword'],
    error: 'auth:validation.passwordMismatch',
  })
