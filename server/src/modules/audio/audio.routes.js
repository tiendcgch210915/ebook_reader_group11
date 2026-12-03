import { Router } from 'express'
import { rateLimit } from 'express-rate-limit'
import { requireAuth, requireRole } from '../../core/auth.js'
import { AppError } from '../../core/errors.js'
import { validate } from '../../core/validate.js'
import * as controller from './audio.controller.js'
import { adminListQuery, chapterParams, generateBody } from './audio.schemas.js'
import { startAudio } from './audio.service.js'

// F5 — Audio (Tien). Full paths after /api; guards on every route because all module routers
// share /api. Flow: audio.routes.js → audio.controller.js → audio.service.js.
const router = Router()
const admin = requireRole('ADMIN')
const chapterId = validate(chapterParams, 'params')

// Starting generation costs money: at most 20 POSTs per user per hour (after requireAuth).
const generateLimiter = rateLimit({
  windowMs: 60 * 60_000,
  limit: 20,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  keyGenerator: (req) => `user:${req.user.id}`,
  handler: (_req, _res, next) =>
    next(
      new AppError(
        429,
        'Too many audio requests. Please try again later.',
        undefined,
        'RATE_LIMITED',
      ),
    ),
})

router.get('/chapters/:id/audio', requireAuth, chapterId, controller.getChapterAudio)
router.post(
  '/chapters/:id/audio',
  requireAuth,
  chapterId,
  generateLimiter,
  controller.postChapterAudio,
)
router.get('/admin/audio', admin, validate(adminListQuery, 'query'), controller.listAdminAudio)
router.post(
  '/admin/chapters/:id/audio',
  admin,
  chapterId,
  validate(generateBody),
  controller.postAdminAudio,
)
router.delete('/admin/chapters/:id/audio', admin, chapterId, controller.deleteAdminAudio)

// Logs "Audio: enabled|disabled (…)" and turns rows left PENDING by a previous process into FAILED.
startAudio()

export default router
