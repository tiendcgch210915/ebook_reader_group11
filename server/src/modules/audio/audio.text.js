import { createHash } from 'node:crypto'

// Sentence punctuation, optionally followed by closing quotes or brackets: `nói."` `(…)`.
const SENTENCE_END = /[.!?…:;]["'\p{Pe}\p{Pf}]*$/u
const PUNCTUATION_END = /\p{P}$/u

// Same split as the reader (ChapterReader: replace → trim → split(/\n\s*\n/) → filter), so
// paragraphs[i] is the text of <p data-p={i}>. NFC and the per-paragraph trim never change
// how many paragraphs there are: a blank-line separator swallows all surrounding whitespace.
export function splitParagraphs(content) {
  return String(content ?? '')
    .replace(/\r\n?/g, '\n')
    .normalize('NFC')
    .trim()
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean)
}

const endSentence = (text) => (SENTENCE_END.test(text) ? text : `${text}.`)

// The exact text sent to Google: "Chương N. Title." then every paragraph, one blank line apart.
// hash identifies that text, so a READY track is valid only while the hash still matches.
export function buildSpeech({ chapterNo, title, content }) {
  const paragraphs = splitParagraphs(content)
  const name = String(title ?? '')
    .normalize('NFC')
    .trim()
  const heading = name
    ? `Chương ${chapterNo}. ${name}${PUNCTUATION_END.test(name) ? '' : '.'}`
    : `Chương ${chapterNo}.`
  const text = [heading, ...paragraphs.map(endSentence)].join('\n\n')
  return {
    text,
    paragraphs,
    hash: createHash('sha256').update(text).digest('hex'),
    chars: text.length,
  }
}

// Each segment of the spoken text (heading, then paragraphs) also costs a pause.
const PAUSE_CHARS = 20

// Estimated start second of every paragraph: the duration is shared out over
// [heading, ...paragraphs] in proportion to (characters + PAUSE_CHARS). An estimate, not a sync.
export function paragraphStarts(text, durationSec) {
  const weights = text.split('\n\n').map((segment) => segment.length + PAUSE_CHARS)
  const total = weights.reduce((sum, weight) => sum + weight, 0)
  const starts = []
  let before = weights[0]
  for (const weight of weights.slice(1)) {
    starts.push(Math.round(((durationSec * before) / total) * 100) / 100)
    before += weight
  }
  return starts
}
