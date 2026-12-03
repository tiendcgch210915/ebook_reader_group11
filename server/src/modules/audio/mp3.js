// Just enough MPEG audio parsing to join Google's per-chunk MP3s and measure the result.

// kbps by bitrate index (1–14) for: MPEG-1 Layer I, II, III; MPEG-2/2.5 Layer I; Layer II & III.
const BITRATES = {
  '1-1': [0, 32, 64, 96, 128, 160, 192, 224, 256, 288, 320, 352, 384, 416, 448],
  '1-2': [0, 32, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320, 384],
  '1-3': [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320],
  '2-1': [0, 32, 48, 56, 64, 80, 96, 112, 128, 144, 160, 176, 192, 224, 256],
  '2-2': [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160],
}
// Hz by version bits (3 = MPEG-1, 2 = MPEG-2, 0 = MPEG-2.5) and sample-rate index.
const SAMPLE_RATES = { 3: [44100, 48000, 32000], 2: [22050, 24000, 16000], 0: [11025, 12000, 8000] }

export function parseFrameHeader(buffer, offset) {
  if (offset < 0 || offset + 4 > buffer.length) return null
  const b1 = buffer[offset + 1]
  if (buffer[offset] !== 0xff || (b1 & 0xe0) !== 0xe0) return null
  const b2 = buffer[offset + 2]
  const b3 = buffer[offset + 3]
  const versionBits = (b1 >> 3) & 3
  const layerBits = (b1 >> 1) & 3
  const bitrateIndex = b2 >> 4
  const sampleRateIndex = (b2 >> 2) & 3
  if (versionBits === 1 || layerBits === 0) return null // reserved
  if (bitrateIndex === 0 || bitrateIndex === 15 || sampleRateIndex === 3) return null // free/bad

  const mpeg1 = versionBits === 3
  const layer = 4 - layerBits
  const table = mpeg1 ? `1-${layer}` : layer === 1 ? '2-1' : '2-2'
  const bitrate = BITRATES[table][bitrateIndex] * 1000
  const sampleRate = SAMPLE_RATES[versionBits][sampleRateIndex]
  const samples = layer === 1 ? 384 : layer === 3 && !mpeg1 ? 576 : 1152
  const padding = (b2 >> 1) & 1
  const length =
    layer === 1
      ? (Math.floor((12 * bitrate) / sampleRate) + padding) * 4
      : Math.floor(((samples / 8) * bitrate) / sampleRate) + padding
  return { mpeg1, layer, sampleRate, samples, length, mono: b3 >> 6 === 3, crc: (b1 & 1) === 0 }
}

// Size of a leading ID3v2 tag (header + syncsafe size + optional footer), or 0.
export function id3v2Length(buffer) {
  if (buffer.length < 10 || buffer.toString('latin1', 0, 3) !== 'ID3') return 0
  const size = buffer.subarray(6, 10).reduce((total, byte) => (total << 7) | (byte & 0x7f), 0)
  return 10 + size + (buffer[5] & 0x10 ? 10 : 0)
}

// A frame whose body is a Xing/Info (LAME) or VBRI header describes the file instead of
// holding audio. Its frame count would make a browser stop at the end of the first chunk.
export function isInfoFrame(buffer, offset, header) {
  if (header.layer !== 3) return false
  const sideInfo = header.mpeg1 ? (header.mono ? 17 : 32) : header.mono ? 9 : 17
  const xing = offset + 4 + (header.crc ? 2 : 0) + sideInfo
  const tag = buffer.toString('latin1', xing, xing + 4)
  return (
    tag === 'Xing' ||
    tag === 'Info' ||
    buffer.toString('latin1', offset + 36, offset + 40) === 'VBRI'
  )
}

// First offset ≥ start holding a valid frame header that is followed by another valid header
// (or by the end of the buffer), which rules out stray 0xFF bytes.
export function findFrame(buffer, start = 0) {
  for (let offset = start; offset + 4 <= buffer.length; offset++) {
    const header = parseFrameHeader(buffer, offset)
    if (!header) continue
    const next = offset + header.length
    if (next === buffer.length || (next < buffer.length && parseFrameHeader(buffer, next)))
      return offset
  }
  return -1
}

function audioFrames(buffer) {
  const first = findFrame(buffer, id3v2Length(buffer))
  if (first === -1) throw new Error('MP3 chunk has no audio frames')
  const header = parseFrameHeader(buffer, first)
  const start = isInfoFrame(buffer, first, header) ? first + header.length : first
  const hasId3v1 =
    buffer.length - 128 >= start &&
    buffer.toString('latin1', buffer.length - 128, buffer.length - 125) === 'TAG'
  return buffer.subarray(start, hasId3v1 ? buffer.length - 128 : buffer.length)
}

// Join chunk MP3s into one stream: drop each chunk's ID3v2 tag and Xing/Info/VBRI frame,
// then concatenate the remaining frames in order.
export function mergeMp3(buffers) {
  return Buffer.concat(buffers.map(audioFrames))
}

// Walk the frame headers and add up samples ÷ sample rate. Junk between frames is skipped
// by resyncing on the next valid header; a truncated last frame is not counted.
export function mp3DurationSec(buffer) {
  let offset = findFrame(buffer, id3v2Length(buffer))
  let seconds = 0
  let first = true
  while (offset !== -1 && offset + 4 <= buffer.length) {
    const header = parseFrameHeader(buffer, offset)
    if (!header || offset + header.length > buffer.length) {
      offset = findFrame(buffer, offset + 1)
      continue
    }
    if (!(first && isInfoFrame(buffer, offset, header)))
      seconds += header.samples / header.sampleRate
    first = false
    offset += header.length
  }
  return seconds
}
