// Replaces globalThis.fetch for one test. handler(request, n) → { status?, body } | Promise of it,
// or throws to simulate a network error. Every request is recorded with its parsed JSON body.
export function stubFetch(t, handler) {
  const original = globalThis.fetch
  const requests = []
  globalThis.fetch = async (url, init = {}) => {
    const request = { url: String(url), headers: init.headers, body: JSON.parse(init.body), init }
    requests.push(request)
    const reply = await handler(request, requests.length)
    const body = typeof reply.body === 'string' ? reply.body : JSON.stringify(reply.body ?? null)
    return new Response(body, {
      status: reply.status ?? 200,
      headers: { 'content-type': 'application/json' },
    })
  }
  t.after(() => {
    globalThis.fetch = original
  })
  return requests
}

// A fetch that never answers until its signal aborts (to test timeouts).
export const hang = (request) =>
  new Promise((_resolve, reject) => {
    const { signal } = request.init
    signal.addEventListener('abort', () => reject(signal.reason), { once: true })
  })

export const openAiText = (text, extra = {}) => ({
  id: 'resp_1',
  status: 'completed',
  model: 'gpt-6-luna',
  output: [
    { type: 'reasoning', id: 'rs_1', summary: [] },
    { type: 'message', role: 'assistant', content: [{ type: 'output_text', text }] },
  ],
  usage: { input_tokens: 100, output_tokens: 20 },
  error: null,
  ...extra,
})

export const claudeText = (text, extra = {}) => ({
  id: 'msg_1',
  type: 'message',
  model: 'claude-sonnet-5-5',
  content: [
    { type: 'thinking', thinking: '', signature: 'x' },
    { type: 'text', text },
  ],
  stop_reason: 'end_turn',
  usage: { input_tokens: 120, output_tokens: 30 },
  ...extra,
})

export const providerError = (message, extra = {}) => ({
  error: { message, type: 'invalid_request_error', ...extra },
})
