import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { describe, it } from 'node:test'
import { buildSpeech, paragraphStarts, splitParagraphs } from '../audio.text.js'

// The reader's own split (ChapterReader.jsx); data-p indexes come from it.
const readerSplit = (content) =>
  content
    .replace(/\r\n?/g, '\n')
    .trim()
    .split(/\n\s*\n/)
    .filter(Boolean)

describe('splitParagraphs', () => {
  it('matches the reader paragraph indexes', () => {
    const samples = [
      'Một.\n\nHai.\n\nBa.',
      'Một.\r\n\r\nHai.\r\n\r\n\r\nBa.',
      '  \n\nMột.\n \n\t\nHai, dòng 1\ndòng 2.\n\n  Ba.  \n\n',
      'Một.\n \nHai.\r\rBa.',
      '— Lời thoại?\n\n— Đáp lại!\n\n',
      '',
      '\n\n\n',
    ]
    for (const content of samples) {
      const reader = readerSplit(content)
      const ours = splitParagraphs(content)
      assert.equal(ours.length, reader.length, JSON.stringify(content))
      ours.forEach((paragraph, index) =>
        assert.equal(paragraph, reader[index].trim().normalize('NFC')),
      )
    }
  })

  it('normalizes to NFC', () => {
    const composed = 'Tiếng Việt'.normalize('NFC')
    const decomposed = composed.normalize('NFD')
    assert.notEqual(decomposed, composed)
    assert.deepEqual(splitParagraphs(decomposed), [composed])
  })
})

describe('buildSpeech', () => {
  const chapter = {
    chapterNo: 3,
    title: 'Ghế cạnh cửa sổ',
    content:
      'Đoạn một.\n\n— Cháu ơi, mấy giờ rồi?\n\nBà nói: "Đi thôi."\n\nKhông có dấu câu\n\nMở ngoặc (xem chú thích)\n\nHai chấm:',
  }

  it('speaks the heading, then each paragraph ending in sentence punctuation', () => {
    const speech = buildSpeech(chapter)
    assert.equal(
      speech.text,
      [
        'Chương 3. Ghế cạnh cửa sổ.',
        'Đoạn một.',
        '— Cháu ơi, mấy giờ rồi?',
        'Bà nói: "Đi thôi."',
        'Không có dấu câu.',
        'Mở ngoặc (xem chú thích).',
        'Hai chấm:',
      ].join('\n\n'),
    )
    assert.equal(speech.paragraphs.length, 6)
    assert.equal(speech.paragraphs[3], 'Không có dấu câu')
  })

  it('keeps a title that already ends in punctuation', () => {
    assert.ok(
      buildSpeech({ ...chapter, title: 'Ai đã gõ cửa?' }).text.startsWith(
        'Chương 3. Ai đã gõ cửa?\n\n',
      ),
    )
    assert.ok(
      buildSpeech({ ...chapter, title: 'Mùa (1975)' }).text.startsWith('Chương 3. Mùa (1975)\n\n'),
    )
  })

  it('hashes the spoken text and counts its characters', () => {
    const speech = buildSpeech(chapter)
    assert.equal(speech.hash, createHash('sha256').update(speech.text).digest('hex'))
    assert.match(speech.hash, /^[0-9a-f]{64}$/)
    assert.equal(speech.chars, speech.text.length)
  })

  it('changes the hash when one word or the chapter number changes', () => {
    const base = buildSpeech(chapter).hash
    assert.notEqual(
      buildSpeech({ ...chapter, content: chapter.content.replace('một', 'hai') }).hash,
      base,
    )
    assert.notEqual(buildSpeech({ ...chapter, chapterNo: 4 }).hash, base)
  })

  it('ignores line endings, outer whitespace and Unicode normalization', () => {
    const base = buildSpeech(chapter).hash
    const variant = {
      ...chapter,
      title: ` ${chapter.title.normalize('NFD')} `,
      content: `\r\n${chapter.content.replace(/\n/g, '\r\n').normalize('NFD')}\r\n\r\n`,
    }
    assert.equal(buildSpeech(variant).hash, base)
  })

  it('returns only the heading for an empty chapter', () => {
    const speech = buildSpeech({ chapterNo: 1, title: 'Trống', content: ' \n\n ' })
    assert.deepEqual(speech.paragraphs, [])
    assert.equal(speech.text, 'Chương 1. Trống.')
  })
})

describe('paragraphStarts', () => {
  it('shares the duration over heading and paragraphs by characters + 20', () => {
    const text = ['H'.repeat(30), 'A'.repeat(80), 'B'.repeat(180), 'C'.repeat(80)].join('\n\n')
    // weights 50, 100, 200, 100 → total 450; starts after 50, 150, 350
    assert.deepEqual(paragraphStarts(text, 90), [10, 30, 70])
  })

  it('returns one start per paragraph, increasing, below the duration', () => {
    const speech = buildSpeech({
      chapterNo: 1,
      title: 'Ghế cạnh cửa sổ',
      content: Array.from(
        { length: 15 },
        (_, i) => `Đoạn ${i + 1}. ${'Chữ '.repeat(10 + i * 3)}`,
      ).join('\n\n'),
    })
    const starts = paragraphStarts(speech.text, 120)
    assert.equal(starts.length, speech.paragraphs.length)
    assert.ok(starts[0] > 0)
    starts.slice(1).forEach((start, i) => assert.ok(start > starts[i]))
    assert.ok(starts.at(-1) < 120)
  })
})
