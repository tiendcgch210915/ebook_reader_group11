import { Router } from 'express'
import { requireRole } from '../../core/auth.js'
import { validate } from '../../core/validate.js'
import { idParams } from '../books/books.admin.schemas.js'
import * as controller from './genres.admin.controller.js'
import { genreSchema } from './genres.admin.schemas.js'

const router = Router()
const admin = requireRole('ADMIN')
const id = validate(idParams, 'params')
const body = validate(genreSchema, 'body')

router.post('/admin/genres', admin, body, controller.createGenre)
router.put('/admin/genres/:id', admin, id, body, controller.updateGenre)
router.delete('/admin/genres/:id', admin, id, controller.deleteGenre)

export default router
