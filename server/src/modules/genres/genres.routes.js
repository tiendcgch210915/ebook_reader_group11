import { Router } from 'express'
import adminRouter from './genres.admin.routes.js'
import * as controller from './genres.controller.js'

const router = Router()

router.get('/genres', controller.listGenres)
router.use(adminRouter)

export default router
