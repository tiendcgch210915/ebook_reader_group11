import { aiError, httpError } from './ai.errors.js'
import { addUsage, postJson } from './ai.http.js'

export const ANTHROPIC_URL = 'https://api.anthropic.com/v1/messages'
export const ANTHROPIC_VERSION = '2023-06-01'

// The answer is the text blocks of content (thinking blocks are skipped).
export const readAnthropic = (json) =>
  (json?.content ?? [])
    .filter((block) => block?.type === 'text')
    .map((block) => block.text ?? '')
    .join('')

// Anthropic Messages API, the fallback (or the only provider when it has the only key).
// Structured output via output_config.format, no beta header; no temperature/top_p/top_k.
export function createAnthropic({ apiKey, model }) {
  return {
    name: 'anthropic',
    model,
    async call({ system, user, schema, maxOutputTokens, signal, attemptMs, onRequest }) {
      let limit = maxOutputTokens
      let usage = { input: 0, output: 0 }
      for (let round = 0; ; round++) {
        const body = {
          model,
          max_tokens: limit,
          system,
          messages: [{ role: 'user', content: user }],
          thinking: { type: 'between_tools' },
          output_config: {
            effort: 'low',
            ...(schema && { format: { type: 'json_schema', schema } }),
          },
        }
        const { status, json } = await postJson(ANTHROPIC_URL, {
          provider: 'anthropic',
          headers: {
            'x-api-key': apiKey,
            'anthropic-version': ANTHROPIC_VERSION,
            'content-type': 'application/json',
          },
          body,
          signal,
          attemptMs,
          onRequest,
        })
        usage = addUsage(usage, json?.usage)
        if (status < 200 || status >= 300) throw httpError('anthropic', status, json, usage)
        if (json?.stop_reason === 'refusal')
          throw aiError('AI_BLOCKED', { provider: 'anthropic', detail: 'refusal', usage })
        if (json?.stop_reason === 'max_tokens') {
          // Thinking plus answer used up max_tokens: once more with twice the room.
          if (round === 0) {
            limit *= 2
            continue
          }
          throw aiError('AI_BAD_OUTPUT', { provider: 'anthropic', detail: 'max_tokens', usage })
        }
        return { text: readAnthropic(json), model: json?.model ?? model, usage }
      }
    },
  }
}
