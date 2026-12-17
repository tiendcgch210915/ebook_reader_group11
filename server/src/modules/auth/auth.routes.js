import { Router } from 'express'
import { rateLimit } from 'express-rate-limit'
import { requireAuth } from '../../core/auth.js'
import { AppError } from '../../core/errors.js'
import { logMailStatus } from '../../core/mailer.js'
import { validate } from '../../core/validate.js'
import * as controller from './auth.controller.js'
import {
  facebookLoginSchema,
  googleLoginSchema,
  loginSchema,
  registerSchema,
  resendOtpSchema,
  verifyEmailSchema,
} from './auth.schemas.js'

const router = Router()
logMailStatus()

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
const verifyEmailLimiter = rateLimit({
  ...limiterOptions,
  windowMs: 15 * 60_000,
  limit: 10,
  skipSuccessfulRequests: true,
})
const resendOtpLimiter = rateLimit({ ...limiterOptions, windowMs: 60 * 60_000, limit: 10 })
const socialLimiter = rateLimit({
  ...limiterOptions,
  windowMs: 15 * 60_000,
  limit: 20,
  skipSuccessfulRequests: true,
})

router.post('/auth/register', registerLimiter, validate(registerSchema), controller.register)
router.post(
  '/auth/verify-email',
  verifyEmailLimiter,
  validate(verifyEmailSchema),
  controller.verifyEmail,
)
router.post('/auth/resend-otp', resendOtpLimiter, validate(resendOtpSchema), controller.resendOtp)
router.post('/auth/login', loginLimiter, validate(loginSchema), controller.login)
router.get('/auth/me', requireAuth, controller.getMe)
router.get('/auth/providers', controller.socialProviders)
router.post('/auth/google', socialLimiter, validate(googleLoginSchema), controller.loginWithGoogle)
router.post(
  '/auth/facebook',
  socialLimiter,
  validate(facebookLoginSchema),
  controller.loginWithFacebook,
)

export default router