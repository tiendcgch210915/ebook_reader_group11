import { z } from 'zod'

const email = z.string().trim().toLowerCase().max(254).pipe(z.email())

export const registerSchema = z.object({
  email,
  password: z.string().min(8).max(72),
  name: z.string().trim().min(1).max(80),
})

export const loginSchema = z.object({
  email,
  password: z.string().min(1).max(72),
})
