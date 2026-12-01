import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { MAX_CHUNK_BYTES, splitChunks } from '../audio.chunks.js'

const bytes = (text) => Buffer.byteLength(text, 'utf8')
const words = (text) => text.split(/\s+/).filter(Boolean)
const sentence = (n) =>
  `Câu số ${n} kể chuyện chuyến tàu đêm chạy dọc bờ biển miền Trung, lúc trời gần sáng.`

function assertChunks(chunks, text, maxBytes = MAX_CHUNK_BYTES) {
  assert.ok(chunks.length > 0)
  for (const chunk of chunks) {
    assert.ok(bytes(chunk) <= maxBytes, `chunk of ${bytes(chunk)} bytes`)
    assert.equal(chunk, chunk.trim())
    assert.ok(!chunk.includes('�'))
    assert.equal(Buffer.from(chunk, 'utf8').toString('utf8'), chunk)
  }
  // Same words, same order: nothing lost, duplicated or cut.
  assert.deepEqual(words(chunks.join(' ')), words(text))
}

describe('splitChunks', () => {
  it('keeps a short text in one chunk', () => {
    const text = 'Chương 1. Mở đầu.\n\nĐoạn một.\n\nĐoạn hai.'
    assert.deepEqual(splitChunks(text), [text])
  })

  it('packs whole paragraphs without splitting them', () => {
    const paragraphs = Array.from({ length: 90 }, (_, i) => `${sentence(i)} ${sentence(i + 100)}`)
    const text = paragraphs.join('\n\n')
    assert.ok(bytes(text) > 3 * MAX_CHUNK_BYTES)
    const chunks = splitChunks(text)
    assertChunks(chunks, text)
    assert.equal(chunks.join('\n\n'), text)
    for (const chunk of chunks)
      for (const paragraph of chunk.split('\n\n')) assert.ok(paragraphs.includes(paragraph))
  })

  it('splits a long paragraph at sentence ends', () => {
    const text = Array.from({ length: 150 }, (_, i) => sentence(i)).join(' ')
    assert.ok(bytes(text) > 2 * MAX_CHUNK_BYTES)
    const chunks = splitChunks(text)
    assertChunks(chunks, text)
    assert.ok(chunks.length >= 3)
    for (const chunk of chunks) assert.match(chunk, /\.$/)
  })

  it('splits a long sentence at spaces, never inside a word', () => {
    const text = Array.from({ length: 1500 }, (_, i) => `từ${i}`).join(' ')
    const chunks = splitChunks(text)
    assertChunks(chunks, text)
    assert.ok(chunks.length >= 2)
  })

  it('never cuts a multi-byte character', () => {
    const text = 'Ở ngõ nhỏ mùa mưa, những giọt nước rơi đều trên mái tôn. '.repeat(30).trim()
    const chunks = splitChunks(text, 100)
    assertChunks(chunks, text, 100)
  })

  it('cuts an oversized single word between grapheme clusters', () => {
    const word = 'Việt🇻🇳'.repeat(400)
    const chunks = splitChunks(word, 500)
    assert.ok(chunks.length > 1)
    for (const chunk of chunks) assert.ok(bytes(chunk) <= 500)
    assert.equal(chunks.join(''), word)
    const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' })
    const all = Array.from(segmenter.segment(word), ({ segment }) => segment)
    let cursor = 0
    for (const chunk of chunks) {
      const parts = Array.from(segmenter.segment(chunk), ({ segment }) => segment)
      assert.deepEqual(parts, all.slice(cursor, cursor + parts.length))
      cursor += parts.length
    }
  })

  it('keeps paragraph order across chunks', () => {
    const text = Array.from({ length: 40 }, (_, i) => `Đoạn ${i}. ${sentence(i).repeat(2)}`).join(
      '\n\n',
    )
    const order = splitChunks(text)
      .join('\n\n')
      .match(/Đoạn \d+\./g)
      .map((label) => Number(label.slice(5, -1)))
    assert.deepEqual(
      order,
      Array.from({ length: 40 }, (_, i) => i),
    )
  })
})
