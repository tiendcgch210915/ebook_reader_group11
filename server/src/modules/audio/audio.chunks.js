// Google accepts up to 5,000 bytes of input per request; stay well below it.
export const MAX_CHUNK_BYTES = 4500

const byteLength = (text) => Buffer.byteLength(text, 'utf8')
// Whitespace after sentence punctuation (and any closing quotes or brackets).
const SENTENCE_BREAK = /(?<=[.!?…]["'\p{Pe}\p{Pf}]*)\s+/u
const graphemes = new Intl.Segmenter(undefined, { granularity: 'grapheme' })

// Split speech text into request-sized chunks, in reading order. Whole paragraphs are packed
// together; a longer paragraph is split at sentence ends, then at spaces. Nothing is ever cut
// inside a word, a multi-byte character or a grapheme (except a single "word" over the limit).
export function splitChunks(text, maxBytes = MAX_CHUNK_BYTES) {
  const paragraphs = text.split(/\n{2,}/).filter((paragraph) => paragraph.trim())
  return pack(
    paragraphs.flatMap((paragraph) => fit(paragraph, maxBytes, 0)),
    '\n\n',
    maxBytes,
  )
}

const levels = [
  (text) => text.split(SENTENCE_BREAK),
  (text) => text.split(/\s+/),
  (text) => Array.from(graphemes.segment(text), ({ segment }) => segment),
]
const separators = [' ', ' ', '']

function fit(text, maxBytes, level) {
  if (byteLength(text) <= maxBytes || level === levels.length) return [text]
  const parts = levels[level](text).filter(Boolean)
  return pack(
    parts.flatMap((part) => fit(part, maxBytes, level + 1)),
    separators[level],
    maxBytes,
  )
}

// Greedy packing: append pieces to the current chunk while it stays within maxBytes.
function pack(pieces, separator, maxBytes) {
  const chunks = []
  const separatorBytes = byteLength(separator)
  let current = ''
  let currentBytes = 0
  for (const piece of pieces) {
    const bytes = byteLength(piece)
    if (current && currentBytes + separatorBytes + bytes <= maxBytes) {
      current += separator + piece
      currentBytes += separatorBytes + bytes
    } else {
      if (current) chunks.push(current)
      current = piece
      currentBytes = bytes
    }
  }
  if (current) chunks.push(current)
  return chunks
}
