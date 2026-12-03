import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { id3v2Length, isInfoFrame, mergeMp3, mp3DurationSec, parseFrameHeader } from '../mp3.js'

// MPEG-2 Layer III, 64 kbps, 24 kHz, mono — what Google returns: 192-byte frames of 576 samples.
const GOOGLE = {
  header: [0xff, 0xf3, 0x84, 0xc4],
  length: 192,
  seconds: 576 / 24000,
  xingAt: 4 + 9,
}
// MPEG-1 Layer III, 128 kbps, 44.1 kHz, stereo: 417 bytes (418 with padding), 1152 samples.
const CD = { header: [0xff, 0xfb, 0x90, 0x00], length: 417, seconds: 1152 / 44100, xingAt: 4 + 32 }

function frame(kind, fill = 0x11, { padding = false } = {}) {
  const bytes = Buffer.alloc(kind.length + (padding ? 1 : 0), fill)
  Buffer.from(kind.header).copy(bytes)
  if (padding) bytes[2] |= 0x02
  return bytes
}

function infoFrame(kind, tag) {
  const bytes = frame(kind, 0)
  bytes.write(tag, tag === 'VBRI' ? 36 : kind.xingAt, 'latin1')
  return bytes
}

function id3(size = 300) {
  const tag = Buffer.alloc(10 + size, 0x41)
  tag.write('ID3', 0, 'latin1')
  tag[3] = 4
  tag[4] = 0
  tag[5] = 0
  tag[6] = (size >> 21) & 0x7f
  tag[7] = (size >> 14) & 0x7f
  tag[8] = (size >> 7) & 0x7f
  tag[9] = size & 0x7f
  return tag
}

const frames = (kind, count, fill) =>
  Buffer.concat(Array.from({ length: count }, () => frame(kind, fill)))
const close = (actual, expected) =>
  assert.ok(Math.abs(actual - expected) < 1e-9, `${actual} ≠ ${expected}`)

describe('parseFrameHeader', () => {
  it('reads Google and MPEG-1 headers', () => {
    const google = parseFrameHeader(frame(GOOGLE), 0)
    assert.deepEqual(
      {
        length: google.length,
        samples: google.samples,
        sampleRate: google.sampleRate,
        mono: google.mono,
      },
      { length: 192, samples: 576, sampleRate: 24000, mono: true },
    )
    const cd = parseFrameHeader(frame(CD), 0)
    assert.equal(cd.length, 417)
    assert.equal(cd.samples, 1152)
    assert.equal(parseFrameHeader(frame(CD, 0, { padding: true }), 0).length, 418)
  })

  it('rejects invalid headers', () => {
    assert.equal(parseFrameHeader(Buffer.from([0xff, 0xe8, 0x84, 0xc4]), 0), null) // reserved version
    assert.equal(parseFrameHeader(Buffer.from([0xff, 0xf3, 0xf4, 0xc4]), 0), null) // bad bitrate
    assert.equal(parseFrameHeader(Buffer.from([0xff, 0xf3, 0x8c, 0xc4]), 0), null) // bad sample rate
    assert.equal(parseFrameHeader(Buffer.from('ID3\x04'), 0), null)
  })
})

describe('mp3DurationSec', () => {
  it('adds up samples ÷ sample rate', () => {
    close(mp3DurationSec(frames(GOOGLE, 1000)), 1000 * GOOGLE.seconds)
    close(mp3DurationSec(frames(CD, 50)), 50 * CD.seconds)
  })

  it('skips an ID3v2 tag and a leading Xing/Info frame', () => {
    const file = Buffer.concat([id3(), infoFrame(GOOGLE, 'Info'), frames(GOOGLE, 100)])
    close(mp3DurationSec(file), 100 * GOOGLE.seconds)
  })

  it('resyncs over junk and ignores a truncated last frame', () => {
    const file = Buffer.concat([
      frames(GOOGLE, 10),
      Buffer.from([0x00, 0xff, 0x13, 0x37]),
      frames(GOOGLE, 10),
      frame(GOOGLE).subarray(0, 50),
    ])
    close(mp3DurationSec(file), 20 * GOOGLE.seconds)
  })

  it('returns 0 without frames', () => {
    assert.equal(mp3DurationSec(Buffer.alloc(0)), 0)
    assert.equal(mp3DurationSec(Buffer.from('not an mp3 at all')), 0)
  })
})

describe('mergeMp3', () => {
  it('drops ID3v2 tags and Xing/Info/VBRI frames, then concatenates in order', () => {
    const chunks = [
      Buffer.concat([id3(), infoFrame(GOOGLE, 'Xing'), frames(GOOGLE, 30, 0x21)]),
      Buffer.concat([id3(64), infoFrame(GOOGLE, 'Info'), frames(GOOGLE, 20, 0x22)]),
      Buffer.concat([infoFrame(CD, 'VBRI'), frames(CD, 5, 0x23)]),
      frames(GOOGLE, 7, 0x24),
    ]
    const merged = mergeMp3(chunks)
    const expected = Buffer.concat([
      frames(GOOGLE, 30, 0x21),
      frames(GOOGLE, 20, 0x22),
      frames(CD, 5, 0x23),
      frames(GOOGLE, 7, 0x24),
    ])
    assert.ok(merged.equals(expected))
    assert.equal(id3v2Length(merged), 0)
    assert.equal(merged.indexOf('Xing'), -1)
    assert.equal(merged.indexOf('Info'), -1)
    assert.equal(merged.indexOf('VBRI'), -1)
    close(mp3DurationSec(merged), 57 * GOOGLE.seconds + 5 * CD.seconds)
  })

  it('keeps a first frame that is plain audio', () => {
    const chunk = frames(GOOGLE, 3, 0x30)
    assert.equal(isInfoFrame(chunk, 0, parseFrameHeader(chunk, 0)), false)
    assert.ok(mergeMp3([chunk]).equals(chunk))
  })

  it('rejects a chunk without audio frames', () => {
    assert.throws(() => mergeMp3([frames(GOOGLE, 2), id3()]), /no audio frames/)
  })
})
