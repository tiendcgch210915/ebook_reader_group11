import { Router } from 'express'
import { requireRole } from '../../core/auth.js'
import { validate } from '../../core/validate.js'
import * as controller from './books.admin.controller.js'
import { idParams, bookSchema } from './books.admin.schemas.js'

const router = Router()
const admin = requireRole('ADMIN')
const id = validate(idParams, 'params')
const body = validate(bookSchema, 'body')

router.post('/admin/books', admin, body, controller.createBook)
router.put('/admin/books/:id', admin, id, body, controller.updateBook)
router.delete('/admin/books/:id', admin, id, controller.deleteBook)

export default router
