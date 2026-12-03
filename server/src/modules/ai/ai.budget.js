import { AppError } from '../../core/errors.js'

// F7 per-user hourly budget: an in-memory sliding window (Map<userId, timestamps[]>), so it
// assumes one API process and starts empty after a restart.
export function createBudget({ limit, windowMs = 60 * 60_000, now = Date.now }) {
  const hits = new Map()

  // Timestamps still inside the window; users with none are forgotten.
  function recent(userId, time) {
    const list = (hits.get(userId) ?? []).filter((at) => time - at < windowMs)
    if (list.length) hits.set(userId, list)
    else hits.delete(userId)
    return list
  }

  const secondsUntil = (time, at) => Math.max(1, Math.ceil((at + windowMs - time) / 1000))

  // { used, remaining, resetInSec }: resetInSec is when the oldest request leaves the window.
  function peek(userId) {
    const time = now()
    const list = recent(userId, time)
    return {
      used: list.length,
      remaining: Math.max(0, limit - list.length),
      resetInSec: list.length ? secondsUntil(time, list[0]) : 0,
    }
  }

  // Called right before a request's first provider call; over the limit → 429 AI_RATE_LIMITED.
  function consume(userId) {
    const time = now()
    if (hits.size > 10_000) for (const id of [...hits.keys()]) recent(id, time)
    const list = recent(userId, time)
    if (list.length >= limit) {
      const error = new AppError(
        429,
        'AI request limit reached. Please try again later.',
        undefined,
        'AI_RATE_LIMITED',
      )
      error.retryAfterSec = secondsUntil(time, list[list.length - limit])
      throw error
    }
    list.push(time)
    hits.set(userId, list)
    return peek(userId)
  }

  return { peek, consume, limit }
}
