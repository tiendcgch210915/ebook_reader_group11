import { Router } from 'express'
import { requireAuth } from '../../core/auth.js'
import { aiReady, logAiStatus } from '../../core/config.js'
import { validate } from '../../core/validate.js'
import * as controller from './ai.controller.js'
import { aiError } from './ai.errors.js'
import { askBody, chapterParams, explainBody, recommendBody, summarizeBody } from './ai.schemas.js'

// F7 — AI (Tien). Full paths after /api; guards on every route, never a path-less router.use,
// because all module routers share /api. Flow: ai.routes.js → ai.controller.js → ai.service.js.
const router = Router()

// With no provider key every POST answers 503; the status and cached summaries still work.
const requireAi = (_req, _res, next) => next(aiReady ? undefined : aiError('AI_NOT_CONFIGURED'))

router.get('/ai/status', requireAuth, controller.getStatus)
router.post('/ai/explain', requireAuth, requireAi, validate(explainBody), controller.postExplain)
router.get(
  '/ai/chapters/:chapterId/summary',
  requireAuth,
  validate(chapterParams, 'params'),
  controller.getSummary,
)
router.post(
  '/ai/summarize',
  requireAuth,
  requireAi,
  validate(summarizeBody),
  controller.postSummarize,
)
router.post('/ai/ask', requireAuth, requireAi, validate(askBody), controller.postAsk)

router.post(
  '/ai/recommend',
  requireAuth,
  requireAi,
  validate(recommendBody),
  controller.postRecommend,
)

// Logs "AI: enabled (primary …, fallback …)" or "AI: disabled (no API key)" once at startup.
logAiStatus()

export default router
