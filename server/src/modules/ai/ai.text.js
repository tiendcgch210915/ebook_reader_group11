import { createHash } from 'node:crypto'
import { splitParagraphs } from '../audio/audio.text.js'

// F7 text helpers: pure functions, no config, no database.

// The reader's paragraph rule (F5 already implements it; paragraphs[i] is <p data-p={i}>).
export { splitParagraphs }

export const WINDOW_RADIUS = 2_500
export const WINDOW_FALLBACK = 5_000
export const BOOK_CONTEXT_MAX_CHARS = 60_000
export const MAX_CITATIONS = 5
export const MAX_QUOTE_CHARS = 200

const nfc = (value) => String(value ?? '').normalize('NFC')
const oneLine = (value) => nfc(value).replace(/\s+/g, ' ').trim()

// The tags that wrap data in our prompts. Book text, selections and questions are untrusted, so
// a copy of one of these tags inside them is defused (‹book_text›) and can't close a data block.
const DATA_TAG = /<\s*(\/?)\s*(book_text|selection|question)\s*>/gi
export const neutralizeTags = (value) => nfc(value).replace(DATA_TAG, '‹$1$2›')

// Cuts a slice of text back to whole words at the edges that are not the real start or end.
function trimToWords(text, cutStart, cutEnd) {
  let result = text
  if (cutStart) result = result.replace(/^\S*\s+/, '')
  if (cutEnd) result = result.replace(/\s+\S*$/, '')
  return result.trim()
}

// Collapses every whitespace run to one space and remembers where each kept character came from.
function collapseWithMap(text) {
  let collapsed = ''
  const origin = []
  let inSpace = false
  for (let i = 0; i < text.length; i++) {
    if (/\s/.test(text[i])) {
      if (!inSpace) {
        collapsed += ' '
        origin.push(i)
      }
      inSpace = true
    } else {
      collapsed += text[i]
      origin.push(i)
      inSpace = false
    }
  }
  return { collapsed, origin }
}

// The part of the chapter around the selection: ±WINDOW_RADIUS characters, found while ignoring
// whitespace differences (the browser joins paragraphs with line breaks). Not found → the start.
export function selectionWindow(content, selection) {
  const text = nfc(content).replace(/\r\n?/g, '\n').trim()
  const needle = oneLine(selection)
  const { collapsed, origin } = collapseWithMap(text)
  const at = needle ? collapsed.indexOf(needle) : -1
  if (at === -1) {
    const end = Math.min(text.length, WINDOW_FALLBACK)
    return trimToWords(text.slice(0, end), false, end < text.length)
  }
  const first = origin[at]
  const last = origin[at + needle.length - 1] + 1
  const start = Math.max(0, first - WINDOW_RADIUS)
  const end = Math.min(text.length, last + WINDOW_RADIUS)
  return trimToWords(text.slice(start, end), start > 0, end < text.length)
}

const words = (value) => new Set(nfc(value).toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [])

function chapterBlock(chapter) {
  const no = chapter.chapterNo
  const paragraphs = splitParagraphs(chapter.content).map((text, index) => ({
    key: `${no}.${index + 1}`,
    chapterId: chapter.id,
    chapterNo: no,
    chapterTitle: chapter.title,
    paragraph: index + 1,
    text,
  }))
  const heading = `== Chapter ${no}: ${neutralizeTags(oneLine(chapter.title))} ==`
  const lines = paragraphs.map((item) => `[${item.key}] ${neutralizeTags(oneLine(item.text))}`)
  return { chapter, heading, lines, paragraphs }
}

const blockLength = (block, count = block.lines.length) =>
  block.heading.length + 1 + block.lines.slice(0, count).reduce((sum, line) => sum + line.length + 1, 0)

// The whole book inside <book_text>, paragraphs numbered [chapterNo.paragraph] (1-based). Over
// BOOK_CONTEXT_MAX_CHARS: the current chapter first, then the chapters sharing the most distinct
// words with the question while they fit; printed in chapter order. Returns the prompt text and a
// Map "N.P" → { chapterId, chapterNo, chapterTitle, paragraph, text } of what was included.
export function bookContext(book, chapters, currentChapterId, question, maxChars = BOOK_CONTEXT_MAX_CHARS) {
  const open = '<book_text>'
  const close = '</book_text>'
  const title = `Book: ${neutralizeTags(oneLine(book.title))} — ${neutralizeTags(oneLine(book.author))}`
  const blocks = [...chapters].sort((a, b) => a.chapterNo - b.chapterNo).map(chapterBlock)
  let room = maxChars - open.length - close.length - title.length - 2

  const chosen = new Map() // block → number of paragraphs kept
  const take = (block) => {
    const full = blockLength(block)
    if (full <= room) {
      chosen.set(block, block.lines.length)
      room -= full
      return
    }
    if (chosen.size) return // only the current chapter may be cut, and only at a paragraph boundary
    let count = 0
    while (count < block.lines.length && blockLength(block, count + 1) <= room) count++
    if (count) {
      chosen.set(block, count)
      room -= blockLength(block, count)
    }
  }

  const current = blocks.find((block) => block.chapter.id === currentChapterId)
  if (current) take(current)
  const asked = words(question)
  const ranked = blocks
    .filter((block) => block !== current)
    .map((block) => {
      const own = words(`${block.chapter.title} ${block.chapter.content}`)
      let shared = 0
      for (const word of asked) if (own.has(word)) shared++
      return { block, shared }
    })
    .sort((a, b) => b.shared - a.shared || a.block.chapter.chapterNo - b.block.chapter.chapterNo)
  for (const { block } of ranked) take(block)

  const map = new Map()
  const body = []
  for (const block of blocks) {
    const count = chosen.get(block)
    if (!count) continue
    body.push(block.heading, ...block.lines.slice(0, count))
    for (const item of block.paragraphs.slice(0, count)) map.set(item.key, item)
  }
  return { text: [open, title, ...body, close].join('\n'), map }
}

// Identifies the text a summary was made from; a different hash means the summary is outdated.
export const textHash = (chapter) =>
  createHash('sha256').update(`${chapter.title}\n${chapter.content}`).digest('hex')

const comparable = (value) => oneLine(value).toLowerCase()

// A quote longer than MAX_QUOTE_CHARS is cut back to whole words; a prefix of a real quote is
// still a real quote.
function clipQuote(quote) {
  if (quote.length <= MAX_QUOTE_CHARS) return quote
  const cut = quote.slice(0, MAX_QUOTE_CHARS)
  return /\s/.test(quote[MAX_QUOTE_CHARS]) ? cut.trim() : cut.replace(/\s+\S*$/, '').trim() || cut
}

// Keeps at most MAX_CITATIONS citations whose paragraph was in the context and whose quote really
// appears in it (NFC, whitespace collapsed, case-insensitive), then drops the [N.P] markers in the
// answer that no kept citation backs. found: false → no citations and no markers.
export function validateCitations(result, map) {
  const citations = []
  const seen = new Set()
  if (result.found) {
    for (const citation of result.citations ?? []) {
      if (citations.length === MAX_CITATIONS) break
      const key = `${citation.chapter}.${citation.paragraph}`
      const entry = map.get(key)
      const quote = clipQuote(oneLine(citation.quote))
      const id = `${key}|${quote.toLowerCase()}`
      if (!entry || !quote || seen.has(id)) continue
      if (!comparable(entry.text).includes(quote.toLowerCase())) continue
      seen.add(id)
      citations.push({ chapter: citation.chapter, paragraph: citation.paragraph, quote })
    }
  }
  const backed = new Set(citations.map((citation) => `${citation.chapter}.${citation.paragraph}`))
  // [3.6] or a group such as [3.6, 3.7]: keep only the backed references, one marker each.
  // Only spaces and tabs before a marker go with it, so line breaks survive.
  const answer = String(result.answer ?? '')
    .replace(/([ \t]*)\[(\d+\.\d+(?:\s*[,;]\s*\d+\.\d+)*)\]/g, (match, space, group) => {
      const kept = group.split(/\s*[,;]\s*/).filter((key) => backed.has(key))
      return kept.length ? `${space}${kept.map((key) => `[${key}]`).join('')}` : ''
    })
    .replace(/^[ \t]+/gm, '')
    .trim()
  return { ...result, answer, citations }
}
