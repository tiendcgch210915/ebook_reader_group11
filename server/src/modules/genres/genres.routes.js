import { Router } from 'express'
import * as controller from './genres.controller.js'

const router = Router()

router.get('/genres', controller.listGenres)

export default router
