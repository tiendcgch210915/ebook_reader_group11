import { aiError } from './ai.errors.js'
import * as service from './ai.service.js'

// The per-user limit error carries retryAfterSec; F1's error handler only writes the JSON body,
// so the header is set here before the error moves on.
const withRetryAfter = (handler) => async (req, res) => {
  try {
    await handler(req, res)
  } catch (error) {
    if (error.retryAfterSec) res.set('Retry-After', String(error.retryAfterSec))
    throw error
  }
}

export function getStatus(req, res) {
  res.set('Cache-Control', 'no-store')
  res.json(service.status(req.user.id))
}

export const postExplain = withRetryAfter(async (req, res) => {
  res.json(await service.explain({ userId: req.user.id, ...req.valid.body }))
})

export async function getSummary(req, res) {
  const summary = await service.getSummary(req.valid.params.chapterId)
  if (!summary) throw aiError('AI_SUMMARY_NOT_FOUND')
  res.json(summary)
}

export const postSummarize = withRetryAfter(async (req, res) => {
  res.json(await service.summarize({ user: req.user, ...req.valid.body }))
})

export const postAsk = withRetryAfter(async (req, res) => {
  res.json(await service.ask({ userId: req.user.id, ...req.valid.body }))
})

export const postRecommend = withRetryAfter(async (req, res) => {
  res.json(await service.recommend({ userId: req.user.id, ...req.valid.body }))
})
