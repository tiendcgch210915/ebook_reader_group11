import { Router } from 'express'
import { z } from 'zod'
import { requireAuth, requireRole } from '../../core/auth.js'
import { validate } from '../../core/validate.js'
import * as controller from './health.controller.js'

const router = Router()

const echoSchema = z.object({ message: z.string().min(1, 'Không được để trống') })

router.get('/health', controller.getHealth) // công khai
router.get('/health/whoami', requireAuth, controller.getWhoAmI) // cần đăng nhập — thử token
router.get('/health/admin', requireRole('ADMIN'), controller.getWhoAmI) // chỉ Admin — thử token
router.post('/health/echo', validate(echoSchema), controller.postEcho) // mẫu validate

export default router
