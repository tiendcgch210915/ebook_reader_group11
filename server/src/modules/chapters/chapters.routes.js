import { Router } from 'express'
import { requireRole } from '../../core/auth.js'
import { validate } from '../../core/validate.js'
import { idParams } from '../books/books.admin.schemas.js'
import * as controller from './chapters.controller.js'
import { bookParams, chapterSchema } from './chapters.schemas.js'

const router = Router()
const admin = requireRole('ADMIN')
const id = validate(idParams, 'params')
const body = validate(chapterSchema, 'body')

router.post(
  '/admin/books/:bookId/chapters',
  admin,
  validate(bookParams, 'params'),
  body,
  controller.createChapter,
)
router.get('/admin/chapters/:id', admin, id, controller.getChapter)
router.put('/admin/chapters/:id', admin, id, body, controller.updateChapter)
router.delete('/admin/chapters/:id', admin, id, controller.deleteChapter)

export default router
