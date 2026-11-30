import { Router } from 'express'
import { validate } from '../../core/validate.js'
import adminRouter from './books.admin.routes.js'
import * as controller from './books.controller.js'
import { bookParamsSchema, booksQuerySchema } from './books.schemas.js'

const router = Router()

router.get('/books', validate(booksQuerySchema, 'query'), controller.listBooks)
router.get('/books/:id', validate(bookParamsSchema, 'params'), controller.getBook)
router.use(adminRouter)

export default router
