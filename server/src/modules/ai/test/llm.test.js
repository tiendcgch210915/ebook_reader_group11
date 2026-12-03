import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { z } from 'zod'
import { ANTHROPIC_URL, createAnthropic } from '../anthropic.js'
import { createLlm, vnDay } from '../llm.js'
import { OPENAI_URL, createOpenAi } from '../openai.js'
import { claudeText, hang, openAiText, providerError, stubFetch } from './fetch-stub.js'

const KEY = 'sk-test-0123456789abcdefSECRET'
const SECRET_TEXT = 'BOOK TEXT THAT MUST NOT BE LOGGED'
const openai = createOpenAi({ apiKey: KEY, model: 'gpt-6-luna' })
const claude = createAnthropic({ apiKey: KEY, model: 'claude-sonnet-5-5' })
const okSchema = {
  type: 'object',
  properties: { ok: { type: 'boolean' } },
  required: ['ok'],
  additionalProperties: false,
}
const okOutput = z.object({ ok: z.boolean() })

function setup(t, { providers = [openai, claude], fallbackMaxPerDay = 50, reply, ...rest } = {}) {
  const lines = []
  const requests = stubFetch(t, reply)
  const llm = createLlm({ providers, fallbackMaxPerDay, log: (line) => lines.push(line), ...rest })
  const count = (url) => requests.filter((request) => request.url === url).length
  return { llm, lines, requests, count }
}

const request = (extra = {}) => ({
  system: 'SYSTEM',
  user: SECRET_TEXT,
  meta: { route: '/ai/explain', userId: 7 },
  ...extra,
})

const byUrl = (openaiReply, claudeReply) => (req, n) =>
  req.url === OPENAI_URL ? openaiReply(req, n) : claudeReply(req, n)

describe('createLlm().generate', () => {
  it('answers from the primary and charges the budget once', async (t) => {
    let charged = 0
    const { llm, count, lines } = setup(t, {
      reply: byUrl(
        () => ({ body: openAiText('Giải thích.') }),
        () => assert.fail('no fallback'),
      ),
    })
    const result = await llm.generate(request({ beforeFirstCall: () => charged++ }))
    assert.equal(result.text, 'Giải thích.')
    assert.equal(result.provider, 'openai')
    assert.equal(result.fallbackUsed, false)
    assert.deepEqual(result.usage, { input: 100, output: 20 })
    assert.equal(charged, 1)
    assert.equal(count(OPENAI_URL), 1)
    const logged = JSON.parse(lines.at(-1).slice(5))
    assert.deepEqual(
      { ...logged, ms: 0 },
      {
        route: '/ai/explain',
        userId: 7,
        provider: 'openai',
        model: 'gpt-6-luna',
        ms: 0,
        inputTokens: 100,
        outputTokens: 20,
        status: 200,
        fallbackUsed: false,
        calls: { openai: 1 },
      },
    )
  })

  it('falls back to Claude when OpenAI fails, without charging twice', async (t) => {
    let charged = 0
    const { llm, count, lines } = setup(t, {
      reply: byUrl(
        () => ({ status: 401, body: providerError(`Incorrect API key provided: ${KEY}`) }),
        () => ({ body: claudeText('Claude trả lời.') }),
      ),
    })
    const result = await llm.generate(request({ beforeFirstCall: () => charged++ }))
    assert.equal(result.text, 'Claude trả lời.')
    assert.equal(result.provider, 'anthropic')
    assert.equal(result.model, 'claude-sonnet-5-5')
    assert.equal(result.fallbackUsed, true)
    assert.equal(charged, 1)
    assert.equal(count(OPENAI_URL), 1)
    assert.equal(count(ANTHROPIC_URL), 1)
    assert.equal(llm.claudeCallsToday(), 1)
    const [primary, last] = lines.map((line) => JSON.parse(line.slice(5)))
    assert.equal(lines.length, 2)
    assert.deepEqual(
      [primary.provider, primary.failed, primary.httpStatus],
      ['openai', 'AI_KEY_INVALID', 401],
    )
    assert.equal(last.fallbackUsed, true)
    assert.deepEqual(last.calls, { openai: 1, anthropic: 1 })
    for (const line of lines) {
      assert.ok(!line.includes(KEY.slice(3, 20)), line)
      assert.ok(!line.includes(SECRET_TEXT), line)
    }
  })

  it('never falls back after a refusal', async (t) => {
    const { llm, count } = setup(t, {
      reply: byUrl(
        () => ({
          body: openAiText('', {
            output: [{ type: 'message', content: [{ type: 'refusal', refusal: 'No.' }] }],
          }),
        }),
        () => assert.fail('no fallback after a refusal'),
      ),
    })
    await assert.rejects(llm.generate(request()), { code: 'AI_BLOCKED', status: 422 })
    assert.equal(count(ANTHROPIC_URL), 0)
  })

  it('throws the last error and logs both when both providers fail', async (t) => {
    const { llm, lines } = setup(t, {
      reply: byUrl(
        () => ({ status: 500, body: providerError('server error') }),
        () => ({ status: 429, body: providerError('rate limited') }),
      ),
    })
    await assert.rejects(llm.generate(request()), { code: 'AI_QUOTA_EXCEEDED', status: 503 })
    const failed = lines.map((line) => JSON.parse(line.slice(5))).filter((entry) => entry.failed)
    assert.deepEqual(
      failed.map((entry) => [entry.provider, entry.failed, entry.httpStatus]),
      [
        ['openai', 'AI_UNAVAILABLE', 500],
        ['anthropic', 'AI_QUOTA_EXCEEDED', 429],
      ],
    )
  })

  it("skips Claude once today's cap is reached and throws the primary's error", async (t) => {
    const { llm, count } = setup(t, {
      fallbackMaxPerDay: 1,
      reply: byUrl(
        () => ({ status: 401, body: providerError('bad key') }),
        () => ({ body: claudeText('Lần một.') }),
      ),
    })
    assert.equal((await llm.generate(request())).provider, 'anthropic')
    await assert.rejects(llm.generate(request()), { code: 'AI_KEY_INVALID' })
    assert.equal(count(ANTHROPIC_URL), 1)
    assert.equal(count(OPENAI_URL), 2)
  })

  it('with Claude as the only provider, a reached cap is AI_QUOTA_EXCEEDED with no call', async (t) => {
    let charged = 0
    const { llm, requests } = setup(t, {
      providers: [claude],
      fallbackMaxPerDay: 0,
      reply: () => assert.fail('no call'),
    })
    await assert.rejects(llm.generate(request({ beforeFirstCall: () => charged++ })), {
      code: 'AI_QUOTA_EXCEEDED',
    })
    assert.equal(requests.length, 0)
    assert.equal(charged, 0)
  })

  it('uses a single provider alone', async (t) => {
    const { llm, requests } = setup(t, {
      providers: [openai],
      reply: () => ({ status: 503, body: providerError('busy') }),
    })
    await assert.rejects(llm.generate(request()), { code: 'AI_UNAVAILABLE' })
    assert.equal(requests.length, 1)
  })

  it('resets the Claude count on a new day in Vietnam', async (t) => {
    const clock = { time: Date.UTC(2026, 11, 3, 16, 59) } // 23:59 in Vietnam
    const { llm } = setup(t, {
      providers: [claude],
      fallbackMaxPerDay: 1,
      now: () => clock.time,
      reply: () => ({ body: claudeText('Có.') }),
    })
    await llm.generate(request())
    await assert.rejects(llm.generate(request()), { code: 'AI_QUOTA_EXCEEDED' })
    clock.time += 2 * 60_000 // 00:01 the next day
    assert.equal((await llm.generate(request())).provider, 'anthropic')
    assert.equal(vnDay(Date.UTC(2026, 11, 3, 17, 0)), '2026-12-04')
  })

  it('retries the same provider once for invalid JSON, then succeeds', async (t) => {
    const { llm, count } = setup(t, {
      reply: byUrl(
        (_req, n) => ({ body: openAiText(n === 1 ? '{"ok": tru' : '{"ok": true}') }),
        () => assert.fail('no fallback'),
      ),
    })
    const result = await llm.generate(request({ schema: okSchema, validate: okOutput }))
    assert.deepEqual(result.data, { ok: true })
    assert.equal(count(OPENAI_URL), 2)
  })

  it('falls back after two invalid outputs (schema mismatch counts as invalid)', async (t) => {
    const { llm, count } = setup(t, {
      reply: byUrl(
        () => ({ body: openAiText('{"ok": "yes"}') }),
        () => ({ body: claudeText('{"ok": false}') }),
      ),
    })
    const result = await llm.generate(request({ schema: okSchema, validate: okOutput }))
    assert.deepEqual(result.data, { ok: false })
    assert.equal(result.provider, 'anthropic')
    assert.equal(count(OPENAI_URL), 2)
    assert.equal(count(ANTHROPIC_URL), 1)
  })

  it('throws 502 AI_BAD_OUTPUT when the only provider keeps answering empty text', async (t) => {
    const { llm, requests } = setup(t, {
      providers: [openai],
      reply: () => ({ body: openAiText('   ') }),
    })
    await assert.rejects(llm.generate(request()), { code: 'AI_BAD_OUTPUT', status: 502 })
    assert.equal(requests.length, 2)
  })

  it('lets a budget error through before any provider call', async (t) => {
    const { llm, requests } = setup(t, { reply: () => assert.fail('no call') })
    const limited = Object.assign(new Error('limit'), { code: 'AI_RATE_LIMITED' })
    await assert.rejects(
      llm.generate(
        request({
          beforeFirstCall: () => {
            throw limited
          },
        }),
      ),
      limited,
    )
    assert.equal(requests.length, 0)
  })

  it('sends at least 2,048 output tokens', async (t) => {
    const { llm, requests } = setup(t, {
      providers: [openai],
      reply: () => ({ body: openAiText('Có.') }),
    })
    await llm.generate(request({ maxOutputTokens: 100 }))
    assert.equal(requests[0].body.max_output_tokens, 2048)
  })

  it('times out an attempt, then falls back within the overall limit', async (t) => {
    const { llm } = setup(t, {
      attemptMs: 30,
      requestMs: 2_000,
      reply: byUrl(hang, () => ({ body: claudeText('Kịp.') })),
    })
    const result = await llm.generate(request())
    assert.equal(result.text, 'Kịp.')
    assert.equal(result.fallbackUsed, true)
  })

  it('stops at the overall limit without starting the fallback', async (t) => {
    const { llm, count } = setup(t, {
      attemptMs: 1_000,
      requestMs: 40,
      reply: byUrl(hang, () => assert.fail('no time left for the fallback')),
    })
    await assert.rejects(llm.generate(request()), { code: 'AI_UNAVAILABLE', detail: 'timeout' })
    assert.equal(count(ANTHROPIC_URL), 0)
  })
})
