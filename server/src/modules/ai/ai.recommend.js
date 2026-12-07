export const MOODS = Object.freeze({ 1: 'awful', 2: 'not great', 3: 'okay', 4: 'good', 5: 'great' })

const MAX_BOOKS = 60
const MAX_CHARS = 60_000
const oneLine = (value) =>
  String(value ?? '')
    .normalize('NFC')
    .replace(/\s+/gu, ' ')
    .trim()
// Keep catalog labels and request delimiters under server control.
const escapeField = (text) =>
  text
    .replaceAll('<', '‹')
    .replaceAll('>', '›')
    .replace(/\[B(\d+)\]/gi, '［B$1］')

const field = (value) => escapeField(oneLine(value))

function clip(text, max) {
  if (text.length <= max) return text
  const prefix = text.slice(0, max - 1)
  const whole = text[max - 1] === ' ' ? prefix : prefix.replace(/\S+$/u, '')
  return whole.trimEnd() + '…'
}

export function catalogEntry(book) {
  const first = book.chapters.reduce(
    (earliest, chapter) =>
      !earliest || chapter.chapterNo < earliest.chapterNo ? chapter : earliest,
    null,
  )
  return [
    `[B${book.id}] ${field(book.title)} — ${field(book.author)}`,
    `Genres: ${book.genres.map(({ genre }) => field(genre.name)).join(', ')} · Language: ${field(book.language)} · Chapters: ${book._count.chapters}`,
    `Description: ${clip(field(book.description), 400) || '(none)'}`,
    ...(first ? [`Opening: ${clip(field(first.content), 280)}`] : []),
  ].join('\n')
}

export function normalizeWords(text) {
  return (
    oneLine(text)
      .toLowerCase()
      .normalize('NFD')
      .replace(/\p{M}/gu, '')
      .replaceAll('đ', 'd')
      .match(/[\p{L}\p{N}]{3,}/gu) ?? []
  )
}

export function buildCatalog(books, { message = '', excludeIds = [] } = {}) {
  const excluded = new Set(excludeIds)
  const entries = books
    .filter((book) => !excluded.has(book.id))
    .map((book) => ({ book, text: catalogEntry(book) }))
  const start = '<catalog>\n'
  const end = '\n</catalog>'
  const capacity = MAX_CHARS - start.length - end.length
  const length = entries.reduce((sum, entry) => sum + entry.text.length + 2, -2)
  if (entries.length > MAX_BOOKS || length > capacity) {
    const query = new Set(normalizeWords(message))
    for (const entry of entries) {
      const { title, author, genres, description } = entry.book
      const words = new Set(
        normalizeWords(
          [title, author, ...genres.map(({ genre }) => genre.name), description].join(' '),
        ),
      )
      entry.score = [...query].filter((word) => words.has(word)).length
    }
    entries.sort(
      (a, b) =>
        b.score - a.score ||
        new Date(b.book.createdAt) - new Date(a.book.createdAt) ||
        a.book.id - b.book.id,
    )
  } else {
    entries.sort((a, b) => a.book.id - b.book.id)
  }
  const selected = []
  const ids = new Set()
  let remaining = capacity
  for (const { book, text } of entries) {
    const size = text.length + (selected.length ? 2 : 0)
    if (size > remaining) continue
    selected.push(text)
    ids.add(book.id)
    remaining -= size
    if (ids.size === MAX_BOOKS) break
  }
  return { text: start + selected.join('\n\n') + end, ids }
}

export function userContent({ mood, message, catalog }) {
  return `<mood>${mood} (${MOODS[mood]})</mood>\n<user_request>${escapeField(String(message ?? '').trim()) || '(none)'}</user_request>\n${catalog}`
}

export function cleanText(text, max) {
  const plain = String(text ?? '')
    .replace(/\*\*|__|`/g, '')
    .replace(/^[ \t]*(?:#{1,6}|[-•])[ \t]+/gm, '')
  return clip(oneLine(plain), max)
}

export function cleanReason(text) {
  return cleanText(text, 200)
    .replace(
      /^(?:phù hợp vì|it fits because|bởi vì|là vì|vì|because|since)(?=[\s,:]|$)[\s,:]*/iu,
      '',
    )
    .replace(/[.!…]+$/gu, '')
    .trim()
}

export function selectPicks(data, ids) {
  if (data.crisis) return { status: 'support', picks: [] }
  const seen = new Set()
  const valid = []
  for (const { bookId, score, reason } of data.picks) {
    if (!ids.has(bookId) || seen.has(bookId)) continue
    seen.add(bookId)
    const cleaned = cleanReason(reason)
    if (score >= 60 && cleaned) valid.push({ bookId, score, reason: cleaned })
  }
  const picks = valid.sort((a, b) => b.score - a.score).slice(0, 3)
  return { status: picks.length ? 'ok' : 'none', picks }
}
