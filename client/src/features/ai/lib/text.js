// AI text is rendered as plain text only (never as HTML): stray Markdown bold markers and heading
// hashes are removed.
export const plainText = (value) =>
  String(value ?? '')
    .replace(/\*\*/g, '')
    .replace(/^[ \t]*#{1,6}[ \t]+/gm, '')
    .trim()

// "… [3.6] …" → [{ text: '… ' }, { chapterNo: 3, paragraph: 6 }, { text: ' …' }]
export function splitMarkers(answer) {
  const parts = []
  let last = 0
  for (const match of answer.matchAll(/\[(\d+)\.(\d+)\]/g)) {
    if (match.index > last) parts.push({ text: answer.slice(last, match.index) })
    parts.push({ chapterNo: Number(match[1]), paragraph: Number(match[2]) })
    last = match.index + match[0].length
  }
  if (last < answer.length) parts.push({ text: answer.slice(last) })
  return parts
}
