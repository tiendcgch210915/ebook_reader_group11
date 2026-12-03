import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { createBudget } from '../ai.budget.js'

describe('createBudget', () => {
  const clock = (start = 1_000_000) => {
    const state = { time: start }
    return { state, now: () => state.time }
  }

  it('counts requests per user and reports what is left', () => {
    const { now } = clock()
    const budget = createBudget({ limit: 3, now })
    assert.deepEqual(budget.peek(7), { used: 0, remaining: 3, resetInSec: 0 })
    budget.consume(7)
    budget.consume(7)
    assert.deepEqual(budget.peek(7), { used: 2, remaining: 1, resetInSec: 3600 })
    assert.deepEqual(budget.peek(8), { used: 0, remaining: 3, resetInSec: 0 })
  })

  it('throws 429 AI_RATE_LIMITED with retryAfterSec once the hour is used up', () => {
    const { state, now } = clock()
    const budget = createBudget({ limit: 2, now })
    budget.consume(1)
    state.time += 10 * 60_000
    budget.consume(1)
    state.time += 5 * 60_000
    assert.throws(
      () => budget.consume(1),
      (error) =>
        error.status === 429 && error.code === 'AI_RATE_LIMITED' && error.retryAfterSec === 45 * 60,
    )
    assert.equal(budget.peek(1).remaining, 0)
    assert.equal(budget.peek(1).used, 2) // a refused request is not counted
  })

  it('slides: a slot frees when the oldest request is an hour old', () => {
    const { state, now } = clock()
    const budget = createBudget({ limit: 2, now })
    budget.consume(1)
    state.time += 30 * 60_000
    budget.consume(1)
    state.time += 30 * 60_000 // the first request is now exactly one hour old
    assert.deepEqual(budget.peek(1), { used: 1, remaining: 1, resetInSec: 30 * 60 })
    budget.consume(1)
    assert.throws(() => budget.consume(1), { code: 'AI_RATE_LIMITED' })
  })
})
