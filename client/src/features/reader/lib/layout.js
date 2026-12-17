export function readerIsDocked() {
  const panel = document.querySelector('.reader-dock:not([hidden])')?.getBoundingClientRect()
  const text = document.querySelector('[data-reader-text]')?.getBoundingClientRect()
  return Boolean(panel && text && (panel.left >= text.right || panel.right <= text.left))
}

export function readingTop() {
  const header = document.querySelector('header')?.getBoundingClientRect().bottom ?? 0
  const controls =
    document.querySelector('[data-reader-controls]')?.getBoundingClientRect().bottom ?? 0
  return Math.max(0, header, controls)
}

export function scrollToReadingArea(y, behavior = 'instant') {
  const top = readingTop()
  const target = top + (window.innerHeight - top) / 3
  window.scrollBy({ top: y - target, behavior })
}
