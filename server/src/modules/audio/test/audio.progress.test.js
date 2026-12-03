import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import {
  createProgress,
  finishStep,
  learnSpeed,
  planSteps,
  progressPercent,
  runningShare,
} from '../audio.progress.js'

describe('runningShare', () => {
  test('follows the clock up to 80% of the expected time', () => {
    assert.equal(runningShare(0, 1000), 0)
    assert.equal(runningShare(400, 1000), 0.4)
    assert.equal(runningShare(800, 1000), 0.8)
  })

  test('then keeps rising towards 1 without reaching it', () => {
    const shares = [900, 1000, 2000, 5000, 60_000].map((ms) => runningShare(ms, 1000))
    for (let i = 1; i < shares.length; i++) assert.ok(shares[i] >= shares[i - 1])
    assert.ok(shares[0] > 0.8)
    assert.ok(shares.at(-1) <= 1)
    assert.ok(runningShare(3000, 1000) < 1)
  })

  test('ignores negative time and a zero expectation', () => {
    assert.equal(runningShare(-50, 1000), 0)
    assert.ok(Number.isFinite(runningShare(0, 0)))
  })
})

describe('planSteps and learnSpeed', () => {
  test('plans one step per request, by length, then one for saving', () => {
    const steps = planSteps(['a'.repeat(1000), 'b'.repeat(500)], 'voice-plan')
    assert.equal(steps.length, 3)
    assert.equal(steps[0], 2 * steps[1])
    assert.ok(steps[2] > 0 && steps[2] < steps[0])
  })

  test('learns the speed of each voice from finished requests', () => {
    const text = ['x'.repeat(1000)]
    const before = planSteps(text, 'voice-slow')[0]
    learnSpeed('voice-slow', 1000, before * 3)
    assert.ok(planSteps(text, 'voice-slow')[0] > before)
    assert.equal(planSteps(text, 'voice-other')[0], before)
  })

  test('ignores empty samples', () => {
    const before = planSteps(['x'.repeat(100)], 'voice-empty')[0]
    learnSpeed('voice-empty', 0, 500)
    assert.equal(planSteps(['x'.repeat(100)], 'voice-empty')[0], before)
  })
})

describe('progressPercent', () => {
  test('starts at 0 and moves with the clock', () => {
    const progress = createProgress([1000, 1000], 0)
    assert.equal(progressPercent(progress, 0), 0)
    assert.equal(progressPercent(progress, 500), 24) // a quarter of the work
  })

  test('a slow request creeps but never passes its own checkpoint', () => {
    const progress = createProgress([1000, 1000], 0)
    const late = progressPercent(progress, 60_000)
    assert.ok(late >= 40 && late <= 49, `got ${late}`)
  })

  test('a finished request moves the bar to its checkpoint', () => {
    const progress = createProgress([1000, 1000], 0)
    progressPercent(progress, 300)
    assert.equal(finishStep(progress, 400), 400)
    assert.equal(progressPercent(progress, 400), 49)
  })

  test('the next step uses the pace measured so far', () => {
    const fast = createProgress([1000, 1000], 0)
    finishStep(fast, 500) // twice as fast as planned
    const slow = createProgress([1000, 1000], 0)
    finishStep(slow, 2000) // twice as slow
    assert.ok(progressPercent(fast, 900) > progressPercent(slow, 2400))
  })

  test('never reaches 100 while the job runs', () => {
    const progress = createProgress([1000, 1000], 0)
    finishStep(progress, 1000)
    assert.ok(progressPercent(progress, 10 * 60_000) <= 99)
    finishStep(progress, 2000)
    assert.equal(progressPercent(progress, 2000), 99)
  })

  test('never goes backwards', () => {
    const progress = createProgress([1000, 1000], 0)
    const later = progressPercent(progress, 1500)
    assert.equal(progressPercent(progress, 100), later)
  })
})
