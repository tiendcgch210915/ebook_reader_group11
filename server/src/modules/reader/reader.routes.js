import { Router } from 'express'
import { requireAuth } from '../../core/auth.js'
import { validate } from '../../core/validate.js'
import * as controller from './reader.controller.js'
import { bookParams, chapterParams, listQuery, progressBody } from './reader.schemas.js'

const router = Router()
router.get(
  '/read/:bookId/:chapterNo',
  requireAuth,
  validate(chapterParams, 'params'),
  controller.readChapter,
)
router.get('/me/progress', requireAuth, validate(listQuery, 'query'), controller.listProgress)
router.get(
  '/me/progress/:bookId',
  requireAuth,
  validate(bookParams, 'params'),
  controller.getProgress,
)
router.put(
  '/me/progress/:bookId',
  requireAuth,
  validate(bookParams, 'params'),
  validate(progressBody),
  controller.saveProgress,
)
export default router
