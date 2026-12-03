import { aiError } from './ai.errors.js'

export const ATTEMPT_MS = 25_000

// One provider HTTP call: plain fetch (looked up at call time, so tests can stub globalThis.fetch),
// at most attemptMs, and also cancelled by the request-wide signal. Network errors and timeouts
// become AI_UNAVAILABLE; any HTTP status is returned to the caller with the parsed JSON body.
export async function postJson(url, { provider, headers, body, signal, attemptMs = ATTEMPT_MS, onRequest }) {
  onRequest?.()
  const attempt = AbortSignal.any([AbortSignal.timeout(attemptMs), ...(signal ? [signal] : [])])
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      signal: attempt,
    })
    const text = await res.text()
    let json = null
    try {
      json = text ? JSON.parse(text) : null
    } catch {
      json = null
    }
    return { status: res.status, json }
  } catch (error) {
    const timedOut = attempt.aborted || error?.name === 'TimeoutError' || error?.name === 'AbortError'
    throw aiError('AI_UNAVAILABLE', {
      provider,
      detail: timedOut ? 'timeout' : `network error (${error?.cause?.code ?? error?.name})`,
    })
  }
}

export const addUsage = (total, usage) => ({
  input: total.input + (Number(usage?.input_tokens) || 0),
  output: total.output + (Number(usage?.output_tokens) || 0),
})
