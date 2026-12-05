import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { ANTHROPIC_URL, createAnthropic } from '../anthropic.js'
import { redact } from '../ai.errors.js'
import { OPENAI_URL, createOpenAi } from '../openai.js'
import { claudeText, hang, openAiText, providerError, stubFetch } from './fetch-stub.js'

const KEY = 'sk-test-0123456789abcdefSECRET'
const schema = {
  type: 'object',
  properties: { ok: { type: 'boolean' } },
  required: ['ok'],
  additionalProperties: false,
}
const ask = { system: 'SYSTEM', user: 'USER', maxOutputTokens: 2048 }
const openai = () => createOpenAi({ apiKey: KEY, model: 'gpt-6-luna', effort: 'low' })
const claude = () => createAnthropic({ apiKey: KEY, model: 'claude-sonnet-5-5' })
const forbidden = ['temperature', 'top_p', 'top_k']

describe('OpenAI Responses API', () => {
  it('sends the documented body and headers', async (t) => {
    const requests = stubFetch(t, () => ({ body: openAiText('{"ok":true}') }))
    await openai().call({ ...ask, schema, schemaName: 'check' })
    const [request] = requests
    assert.equal(request.url, OPENAI_URL)
    assert.equal(request.headers.Authorization, `Bearer ${KEY}`)
    assert.equal(request.headers['Content-Type'], 'application/json')
    assert.deepEqual(request.body, {
      model: 'gpt-6-luna',
      input: [
        { role: 'developer', content: 'SYSTEM' },
        { role: 'user', content: 'USER' },
      ],
      reasoning: { effort: 'low' },
      max_output_tokens: 2048,
      store: false,
      text: { format: { type: 'json_schema', name: 'check', strict: true, schema } },
    })
    for (const key of forbidden) assert.ok(!(key in request.body))
  })

  it('omits text.format without a schema', async (t) => {
    const requests = stubFetch(t, () => ({ body: openAiText('Xin chào') }))
    await openai().call(ask)
    assert.ok(!('text' in requests[0].body))
  })

  it('joins the output_text parts of message items and skips reasoning items', async (t) => {
    stubFetch(t, () => ({
      body: openAiText('', {
        model: 'gpt-6-luna-2026-11-01',
        output: [
          { type: 'reasoning', summary: [{ type: 'summary_text', text: 'NOT THE ANSWER' }] },
          {
            type: 'message',
            content: [
              { type: 'output_text', text: 'Phần một, ' },
              { type: 'output_text', text: 'phần hai.' },
            ],
          },
        ],
      }),
    }))
    const result = await openai().call(ask)
    assert.equal(result.text, 'Phần một, phần hai.')
    assert.equal(result.model, 'gpt-6-luna-2026-11-01')
    assert.deepEqual(result.usage, { input: 100, output: 20 })
  })

  it('turns a refusal part into 422 AI_BLOCKED', async (t) => {
    stubFetch(t, () => ({
      body: openAiText('', {
        output: [{ type: 'message', content: [{ type: 'refusal', refusal: 'I cannot help.' }] }],
      }),
    }))
    await assert.rejects(openai().call(ask), { status: 422, code: 'AI_BLOCKED' })
  })

  it('retries an incomplete response once with max_output_tokens doubled', async (t) => {
    const requests = stubFetch(t, (_request, n) =>
      n === 1
        ? {
            body: openAiText('', {
              status: 'incomplete',
              incomplete_details: { reason: 'max_output_tokens' },
              output: [{ type: 'reasoning', summary: [] }],
              usage: { input_tokens: 100, output_tokens: 2048 },
            }),
          }
        : { body: openAiText('Xong.') },
    )
    const result = await openai().call(ask)
    assert.equal(result.text, 'Xong.')
    assert.deepEqual(
      requests.map((request) => request.body.max_output_tokens),
      [2048, 4096],
    )
    assert.deepEqual(result.usage, { input: 200, output: 2068 })
  })

  it('gives up with AI_BAD_OUTPUT when the doubled attempt is incomplete too', async (t) => {
    const incomplete = openAiText('', {
      status: 'incomplete',
      incomplete_details: { reason: 'max_output_tokens' },
    })
    const requests = stubFetch(t, () => ({ body: incomplete }))
    await assert.rejects(openai().call(ask), { status: 502, code: 'AI_BAD_OUTPUT' })
    assert.equal(requests.length, 2)
  })
})

describe('Anthropic Messages API', () => {
  it('sends the documented body and headers', async (t) => {
    const requests = stubFetch(t, () => ({ body: claudeText('{"ok":true}') }))
    await claude().call({ ...ask, schema })
    const [request] = requests
    assert.equal(request.url, ANTHROPIC_URL)
    assert.deepEqual(request.headers, {
      'x-api-key': KEY,
      'anthropic-version': '2023-06-01',
      'content-type': 'application/json',
    })
    assert.deepEqual(request.body, {
      model: 'claude-sonnet-5-5',
      max_tokens: 2048,
      system: 'SYSTEM',
      messages: [{ role: 'user', content: 'USER' }],
      thinking: { type: 'between_tools' },
      output_config: { effort: 'low', format: { type: 'json_schema', schema } },
    })
    for (const key of forbidden) assert.ok(!(key in request.body))
  })

  it('joins the text blocks and skips thinking blocks', async (t) => {
    stubFetch(t, () => ({
      body: claudeText('', {
        content: [
          { type: 'thinking', thinking: 'NOT THE ANSWER', signature: 's' },
          { type: 'text', text: 'Một ' },
          { type: 'text', text: 'hai.' },
        ],
      }),
    }))
    const result = await claude().call(ask)
    assert.equal(result.text, 'Một hai.')
    assert.equal(result.model, 'claude-sonnet-5-5')
    assert.deepEqual(result.usage, { input: 120, output: 30 })
  })

  it('maps stop_reason refusal to AI_BLOCKED and retries max_tokens once, doubled', async (t) => {
    stubFetch(t, () => ({ body: claudeText('', { stop_reason: 'refusal' }) }))
    await assert.rejects(claude().call(ask), { code: 'AI_BLOCKED' })
  })

  it('retries max_tokens once with max_tokens doubled', async (t) => {
    const requests = stubFetch(t, (_request, n) => ({
      body: n === 1 ? claudeText('cắt ngang', { stop_reason: 'max_tokens' }) : claudeText('Đủ.'),
    }))
    const result = await claude().call(ask)
    assert.equal(result.text, 'Đủ.')
    assert.deepEqual(
      requests.map((request) => request.body.max_tokens),
      [2048, 4096],
    )
  })
})

describe('error mapping', () => {
  const cases = [
    [401, 'AI_KEY_INVALID'],
    [403, 'AI_KEY_INVALID'],
    [404, 'AI_MODEL_NOT_FOUND'],
    [402, 'AI_QUOTA_EXCEEDED'],
    [429, 'AI_QUOTA_EXCEEDED'],
    [500, 'AI_UNAVAILABLE'],
    [503, 'AI_UNAVAILABLE'],
    [529, 'AI_UNAVAILABLE'],
    [400, 'AI_UNAVAILABLE'],
    [413, 'AI_UNAVAILABLE'],
  ]
  for (const [name, provider] of [
    ['openai', openai],
    ['anthropic', claude],
  ])
    it(`${name}: HTTP status → 503 with our code`, async (t) => {
      let status = 0
      stubFetch(t, () => ({ status, body: providerError(`failed with ${KEY}`) }))
      for (const [httpStatus, code] of cases) {
        status = httpStatus
        const error = await provider()
          .call(ask)
          .then(
            () => assert.fail('should reject'),
            (rejected) => rejected,
          )
        assert.equal(error.code, code, `${httpStatus}`)
        assert.equal(error.status, 503)
        assert.equal(error.httpStatus, httpStatus)
        assert.ok(!JSON.stringify({ ...error, message: error.message }).includes(KEY))
      }
    })

  it('treats OpenAI 400 model_not_found as AI_MODEL_NOT_FOUND', async (t) => {
    stubFetch(t, () => ({
      status: 400,
      body: providerError('The model does not exist', { code: 'model_not_found' }),
    }))
    await assert.rejects(openai().call(ask), { code: 'AI_MODEL_NOT_FOUND', status: 503 })
  })

  it('maps network errors and timeouts to AI_UNAVAILABLE', async (t) => {
    stubFetch(t, () => {
      throw new TypeError('fetch failed')
    })
    await assert.rejects(claude().call(ask), { code: 'AI_UNAVAILABLE', detail: /network/ })
  })

  it('aborts an attempt after attemptMs', async (t) => {
    stubFetch(t, hang)
    const started = Date.now()
    await assert.rejects(openai().call({ ...ask, attemptMs: 30 }), {
      code: 'AI_UNAVAILABLE',
      detail: 'timeout',
    })
    assert.ok(Date.now() - started < 2_000)
  })

  it('redacts keys and caps provider messages at 200 characters', () => {
    const text = redact(`Incorrect API key provided: sk-proj-AbC123****wxyz. ${'x'.repeat(300)}`)
    assert.ok(!text.includes('AbC123'))
    assert.ok(text.includes('sk-[redacted]'))
    assert.ok(text.length <= 200)
  })
})
