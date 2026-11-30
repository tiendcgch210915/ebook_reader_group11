import { Router } from 'express'
import { rateLimit } from 'express-rate-limit'
import { requireAuth } from '../../core/auth.js'
import { AppError } from '../../core/errors.js'
import { validate } from '../../core/validate.js'
import * as controller from './auth.controller.js'
import { loginSchema, registerSchema } from './auth.schemas.js'

const router = Router()

const limiterOptions = {
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler: (_req, _res, next) =>
    next(
      new AppError(429, 'Too many attempts. Please try again later.', undefined, 'RATE_LIMITED'),
    ),
}
const loginLimiter = rateLimit({
  ...limiterOptions,
  windowMs: 15 * 60_000,
  limit: 10,
  skipSuccessfulRequests: true,
})
const registerLimiter = rateLimit({ ...limiterOptions, windowMs: 60 * 60_000, limit: 20 })

router.post('/auth/register', registerLimiter, validate(registerSchema), controller.register)
router.post('/auth/login', loginLimiter, validate(loginSchema), controller.login)
router.get('/auth/me', requireAuth, controller.getMe)

export default router
