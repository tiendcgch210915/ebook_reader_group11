import { useEffect } from 'react'
import { readingTop, scrollToReadingArea } from '../../reader/lib/layout.js'
import { findParagraph } from '../lib/article.js'

const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

// Marks exactly one `article [data-p="i"]` with data-audio-active="true" and, while `follow`
// is on and audio is playing, brings off-screen paragraphs into the reading area.
export function useParagraphHighlight({ active, follow, playing }) {
  useEffect(() => {
    if (active == null || active < 0) return
    const paragraph = findParagraph(active)
    if (!paragraph) return
    paragraph.setAttribute('data-audio-active', 'true')
    return () => paragraph.removeAttribute('data-audio-active')
  }, [active])

  useEffect(() => {
    if (!follow || !playing || active == null || active < 0) return
    const paragraph = findParagraph(active)
    if (!paragraph) return
    const top = readingTop()
    const bottom = window.innerHeight
    const y = paragraph.getBoundingClientRect().top
    if (y >= top && y <= bottom - 48) return
    scrollToReadingArea(y, reducedMotion() ? 'auto' : 'smooth')
  }, [active, follow, playing])
}
