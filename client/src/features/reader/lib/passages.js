export function chapterSource(content) {
  const paragraphs = content
    .replace(/\r\n?/g, '\n')
    .trim()
    .split(/\n\s*\n/)
    .filter(Boolean)
  const starts = []
  let offset = 0
  for (const paragraph of paragraphs) {
    starts.push(offset)
    offset += paragraph.length + 2
  }
  return { paragraphs, starts, text: paragraphs.join('\n\n') }
}

function offsetAt(article, source, node, offset) {
  if (node === article) return source.starts[offset] ?? source.text.length
  const paragraph = node.nodeType === Node.TEXT_NODE ? node.parentElement : node
  const start = source.starts[Number(paragraph.dataset?.p)]
  if (start == null) return null
  // Reader paragraphs each contain one text node. A boundary on the element is before or after it.
  const local =
    node.nodeType === Node.TEXT_NODE ? offset : offset === 0 ? 0 : paragraph.textContent.length
  return start + local
}

export function selectedPassage(article, source, range) {
  const start = offsetAt(article, source, range.startContainer, range.startOffset)
  const end = offsetAt(article, source, range.endContainer, range.endOffset)
  if (start == null || end == null) return null
  const selected = source.text.slice(start, end)
  const trimmed = selected.trimStart()
  const quote = trimmed
    .slice(0, 2000)
    .replace(/[\uD800-\uDBFF]$/, '')
    .trimEnd()
  return quote ? { quote, sourceOffset: start + selected.length - trimmed.length } : null
}

export function resolvePassage(source, { quote, sourceOffset }) {
  if (!quote || !Number.isInteger(sourceOffset) || sourceOffset < 0) return null
  let offset = sourceOffset
  if (!source.text.startsWith(quote, offset)) {
    // A unique match can recover a passage that moved when a chapter was edited.
    offset = source.text.indexOf(quote)
    if (offset < 0 || offset !== source.text.lastIndexOf(quote)) return null
  }
  const paragraph = source.starts.findLastIndex((start) => start <= offset)
  return paragraph < 0 ? null : { paragraph, offset: offset - source.starts[paragraph] }
}
