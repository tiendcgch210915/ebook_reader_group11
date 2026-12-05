import { aiError, httpError, redact } from './ai.errors.js'
import { addUsage, postJson } from './ai.http.js'

export const OPENAI_URL = 'https://api.openai.com/v1/responses'

// The answer is the output_text parts of the "message" items; "reasoning" items are skipped.
export function readOpenAi(json) {
  let text = ''
  let refusal = ''
  for (const item of json?.output ?? []) {
    if (item?.type !== 'message') continue
    for (const part of item.content ?? []) {
      if (part?.type === 'output_text') text += part.text ?? ''
      else if (part?.type === 'refusal') refusal += part.refusal ?? 'refused'
    }
  }
  return { text, refusal }
}

// OpenAI Responses API, primary provider. No temperature/top_p/top_k; store: false.
export function createOpenAi({ apiKey, model, effort = 'low' }) {
  return {
    name: 'openai',
    model,
    async call({ system, user, schema, schemaName = 'result', maxOutputTokens, signal, attemptMs, onRequest }) {
      let limit = maxOutputTokens
      let usage = { input: 0, output: 0 }
      for (let round = 0; ; round++) {
        const body = {
          model,
          input: [
            { role: 'developer', content: system },
            { role: 'user', content: user },
          ],
          reasoning: { effort },
          max_output_tokens: limit,
          store: false,
          ...(schema && {
            text: { format: { type: 'json_schema', name: schemaName, strict: true, schema } },
          }),
        }
        const { status, json } = await postJson(OPENAI_URL, {
          provider: 'openai',
          headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
          body,
          signal,
          attemptMs,
          onRequest,
        })
        usage = addUsage(usage, json?.usage)
        if (status < 200 || status >= 300) throw httpError('openai', status, json, usage)
        const { text, refusal } = readOpenAi(json)
        if (refusal) throw aiError('AI_BLOCKED', { provider: 'openai', detail: redact(refusal), usage })
        if (json?.status === 'incomplete') {
          const reason = json.incomplete_details?.reason ?? 'unknown'
          if (reason === 'content_filter')
            throw aiError('AI_BLOCKED', { provider: 'openai', detail: 'content_filter', usage })
          // Reasoning plus answer used up max_output_tokens: once more with twice the room.
          if (round === 0) {
            limit *= 2
            continue
          }
          throw aiError('AI_BAD_OUTPUT', { provider: 'openai', detail: `incomplete (${reason})`, usage })
        }
        if (json?.status === 'failed')
          throw aiError('AI_UNAVAILABLE', {
            provider: 'openai',
            detail: redact(json.error?.message ?? 'failed'),
            usage,
          })
        return { text, model: json?.model ?? model, usage }
      }
    },
  }
}
