import { aiError, isAiError } from './ai.errors.js'
import { ATTEMPT_MS } from './ai.http.js'

export const REQUEST_MS = 50_000
export const MIN_OUTPUT_TOKENS = 2_048
const VN_OFFSET_MS = 7 * 60 * 60_000 // Asia/Ho_Chi_Minh has no daylight saving

// Calendar day in Vietnam (UTC+7), e.g. "2026-12-03".
export const vnDay = (time) => new Date(time + VN_OFFSET_MS).toISOString().slice(0, 10)

// Empty output, invalid JSON or a Zod mismatch is "invalid output"; anything else is usable.
function check(text, { schema, validate }) {
  const raw = String(text ?? '').trim()
  if (!raw) return { problem: 'empty output' }
  let value = raw
  if (schema) {
    try {
      value = JSON.parse(raw.replace(/^```(?:json)?\s*|\s*```$/g, ''))
    } catch {
      return { problem: 'invalid JSON' }
    }
  }
  if (validate) {
    const parsed = validate.safeParse(value)
    if (!parsed.success) return { problem: 'output does not match the schema' }
    value = parsed.data
  }
  return { text: raw, data: value }
}

// providers: [primary, secondary?] from openai.js / anthropic.js. The secondary runs only when the
// primary failed with anything but AI_BLOCKED, time is left and, for Claude, fewer than
// fallbackMaxPerDay Claude calls were made today. Every Claude HTTP call counts toward that cap.
export function createLlm({
  providers,
  fallbackMaxPerDay,
  now = Date.now,
  attemptMs = ATTEMPT_MS,
  requestMs = REQUEST_MS,
  log = (line) => console.log(line),
}) {
  const claude = { day: '', calls: 0 }
  const claudeCallsToday = () => {
    const day = vnDay(now())
    if (claude.day !== day) Object.assign(claude, { day, calls: 0 })
    return claude.calls
  }

  // Logged: route, userId, provider, model, ms, tokens, status, fallbackUsed. Never keys or text.
  // Each failed provider also gets its own line (code, HTTP status, redacted provider message) as
  // soon as it fails, so a fallback that then succeeds still shows why the primary failed.
  const write = (fields) => log(`[ai] ${JSON.stringify(fields)}`)

  // generate({ system, user, schema?, schemaName?, maxOutputTokens?, validate?, meta?, beforeFirstCall? })
  // → { text, data, model, provider, usage, fallbackUsed }. beforeFirstCall (the per-user budget)
  // runs once, right before the first provider call, and may throw.
  async function generate({
    system,
    user,
    schema,
    schemaName,
    maxOutputTokens = MIN_OUTPUT_TOKENS,
    validate,
    meta = {},
    beforeFirstCall,
    resultLogFields,
    fallbackOnBadOutput = true,
  }) {
    if (!providers.length) throw aiError('AI_NOT_CONFIGURED')
    const started = performance.now()
    const signal = AbortSignal.timeout(requestMs)
    const usage = { input: 0, output: 0 }
    const calls = {}
    const failures = []
    const { route, userId, mood, lang, catalogSize, excludedCount } = meta
    const base = { route, userId, mood, lang, catalogSize, excludedCount }
    const request = {
      system,
      user,
      schema,
      schemaName,
      maxOutputTokens: Math.max(MIN_OUTPUT_TOKENS, maxOutputTokens),
      signal,
      attemptMs,
    }
    let charged = false
    const addUsage = (more) => {
      usage.input += more?.input ?? 0
      usage.output += more?.output ?? 0
    }
    const fail = (provider, error) => {
      failures.push({ provider, error })
      write({
        ...base,
        provider: provider.name,
        model: provider.model,
        failed: error.code,
        httpStatus: error.httpStatus,
        // A provider error may quote the submitted catalog or request.
        ...(meta.route !== '/ai/recommend' && { detail: error.detail }),
      })
    }

    // One provider, retried once only when its output is empty or invalid.
    async function attempt(provider) {
      const onRequest = () => {
        calls[provider.name] = (calls[provider.name] ?? 0) + 1
        if (provider.name === 'anthropic') {
          claudeCallsToday()
          claude.calls++
        }
      }
      let problem
      for (let round = 0; round < 2 && !signal.aborted; round++) {
        let result
        try {
          result = await provider.call({ ...request, onRequest })
        } catch (error) {
          addUsage(error.usage)
          throw error
        }
        addUsage(result.usage)
        const checked = check(result.text, { schema, validate })
        if (!checked.problem) return { ...checked, model: result.model }
        problem = checked.problem
      }
      throw aiError(signal.aborted ? 'AI_UNAVAILABLE' : 'AI_BAD_OUTPUT', {
        provider: provider.name,
        detail: signal.aborted ? 'timeout' : problem,
      })
    }

    for (const [index, provider] of providers.entries()) {
      if (index > 0 && (failures.at(-1)?.error.code === 'AI_BLOCKED' || signal.aborted)) break
      if (provider.name === 'anthropic' && claudeCallsToday() >= fallbackMaxPerDay) {
        if (index === 0)
          fail(
            provider,
            aiError('AI_QUOTA_EXCEEDED', { provider: 'anthropic', detail: 'daily Claude cap' }),
          )
        else write({ ...base, provider: 'anthropic', skipped: 'daily Claude cap reached' })
        break
      }
      if (!charged) {
        beforeFirstCall?.()
        charged = true
      }
      try {
        const result = await attempt(provider)
        write({
          ...base,
          provider: provider.name,
          model: result.model,
          ms: Math.round(performance.now() - started),
          inputTokens: usage.input,
          outputTokens: usage.output,
          status: 200,
          ...resultLogFields?.(result.data),
          fallbackUsed: index > 0,
          calls,
        })
        return { ...result, provider: provider.name, usage: { ...usage }, fallbackUsed: index > 0 }
      } catch (error) {
        if (!isAiError(error)) throw error
        fail(provider, error)
        if (!fallbackOnBadOutput && error.code === 'AI_BAD_OUTPUT') break
      }
    }

    const last = failures.at(-1).error
    write({
      ...base,
      provider: failures.at(-1).provider.name,
      ms: Math.round(performance.now() - started),
      inputTokens: usage.input,
      outputTokens: usage.output,
      status: last.status,
      code: last.code,
      fallbackUsed: failures.length > 1,
      calls,
    })
    throw last
  }

  return { generate, claudeCallsToday, providers }
}
