// How far a generation job has got, for the "preparing" bar: 0–99 while PENDING. READY replaces
// it, so 100% is never shown before the file exists.
//
// A job is a list of steps: one text-to-speech request per chunk, then saving the MP3. Each step
// weighs its expected duration, from the speed measured on earlier requests. Finished steps count
// in full. The running step counts by elapsed time and slows down past 80% of its expected time,
// so a slow request makes the bar creep instead of running ahead of the work.

// Measured on this project's chapters (WaveNet voice): about 4.5 ms of Google time per character,
// and about 1 s to save a 1,900-character chapter (the MP3 grows with the text).
const DEFAULT_MS_PER_CHAR = 4.5
const SAVE_BASE_MS = 400
const SAVE_MS_PER_CHAR = 0.35
const KNEE = 0.8 // share of a step counted in step with the clock
const TAIL = 0.5 // how slowly the rest is approached, in expected durations
const LEARN_RATE = 0.3
const PACE_LIMITS = [0.25, 4]

const msPerChar = new Map() // voice → moving average over this process's finished requests

// Expected milliseconds of each step: one per chunk, then saving.
export function planSteps(chunks, voice) {
  const rate = msPerChar.get(voice) ?? DEFAULT_MS_PER_CHAR
  const chars = chunks.reduce((total, chunk) => total + chunk.length, 0)
  return [...chunks.map((chunk) => chunk.length * rate), SAVE_BASE_MS + chars * SAVE_MS_PER_CHAR]
}

export function learnSpeed(voice, chars, ms) {
  if (!(chars > 0) || !(ms >= 0)) return
  const previous = msPerChar.get(voice) ?? DEFAULT_MS_PER_CHAR
  msPerChar.set(voice, previous + (ms / chars - previous) * LEARN_RATE)
}

// Share of a running step to count after `elapsed` ms, when it should take `expected` ms.
export function runningShare(elapsed, expected) {
  const x = Math.max(0, elapsed) / Math.max(1, expected)
  if (x <= KNEE) return x
  return 1 - (1 - KNEE) * Math.exp(-(x - KNEE) / TAIL)
}

export function createProgress(steps, now) {
  return { steps, done: 0, stepStartedAt: now, planned: 0, spent: 0, percent: 0 }
}

// The running step finished at `now` and the next one starts. Returns how long it took.
export function finishStep(progress, now) {
  const took = now - progress.stepStartedAt
  progress.planned += progress.steps[progress.done] ?? 0
  progress.spent += took
  progress.done += 1
  progress.stepStartedAt = now
  return took
}

// 0–99, never lower than an earlier answer.
export function progressPercent(progress, now) {
  const { steps, done } = progress
  const total = steps.reduce((sum, ms) => sum + ms, 0)
  let worked = steps.slice(0, done).reduce((sum, ms) => sum + ms, 0)
  if (done < steps.length) {
    // This job's pace so far: when Google is slow, the next request will be slow too.
    const pace = progress.planned ? progress.spent / progress.planned : 1
    const expected = steps[done] * Math.min(PACE_LIMITS[1], Math.max(PACE_LIMITS[0], pace))
    worked += steps[done] * runningShare(now - progress.stepStartedAt, expected)
  }
  const percent = total > 0 ? Math.min(99, Math.floor((99 * worked) / total)) : 0
  progress.percent = Math.max(progress.percent, percent)
  return progress.percent
}
