import { AppError } from '../../core/errors.js'

// F7 error codes → HTTP status and the English fallback message the client gets (the client
// translates by code). Provider details stay in the server log.
export const AI_ERRORS = {
  AI_NOT_CONFIGURED: [503, 'AI is not configured on this server'],
  AI_RATE_LIMITED: [429, 'AI request limit reached. Please try again later.'],
  AI_KEY_INVALID: [503, 'The AI provider rejected the API key'],
  AI_MODEL_NOT_FOUND: [503, 'The AI model was not found'],
  AI_QUOTA_EXCEEDED: [503, "The AI provider's quota is used up"],
  AI_UNAVAILABLE: [503, 'The AI service is unavailable. Please try again later.'],
  AI_BLOCKED: [422, 'The AI declined to answer this request'],
  AI_BAD_OUTPUT: [502, 'The AI returned an unusable answer. Please try again.'],
  AI_SUMMARY_NOT_FOUND: [404, 'No summary for this chapter yet'],
}

// details: { provider, httpStatus, detail, usage, retryAfterSec } for logs and headers only.
export function aiError(code, details = {}) {
  const [status, message] = AI_ERRORS[code]
  return Object.assign(new AppError(status, message, undefined, code), details)
}

export const isAiError = (error) => error instanceof AppError && error.code in AI_ERRORS

// Provider messages can echo a masked key ("sk-…abcd"); never log more than this.
export const redact = (value) =>
  String(value ?? '')
    .replace(/sk-[A-Za-z0-9_*.-]{4,}/g, 'sk-[redacted]')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 200)

// HTTP status of a failed provider call → our code. OpenAI may answer an unknown model with
// 400 model_not_found instead of 404.
export function codeForStatus(status, body) {
  if (status === 401 || status === 403) return 'AI_KEY_INVALID'
  if (status === 404) return 'AI_MODEL_NOT_FOUND'
  if (status === 400 && body?.error?.code === 'model_not_found') return 'AI_MODEL_NOT_FOUND'
  if (status === 402 || status === 429) return 'AI_QUOTA_EXCEEDED'
  return 'AI_UNAVAILABLE' // 5xx, 529 and any other 4xx (e.g. Claude's 400 for a reached spend limit)
}

export const httpError = (provider, status, body, usage) =>
  aiError(codeForStatus(status, body), {
    provider,
    httpStatus: status,
    detail: redact(body?.error?.message ?? `HTTP ${status}`),
    usage,
  })
