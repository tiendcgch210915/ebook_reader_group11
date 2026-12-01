import { useEffect } from 'react'
import { findArticle, findParagraph } from '../lib/article.js'

const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

// Top of the visible text: below the sticky site header and the sticky reader toolbar.
function visibleTop() {
  const header = document.querySelector('header')?.getBoundingClientRect().bottom ?? 0
  const toolbar =
    findArticle()
      ?.closest('section')
      ?.querySelector(':scope > [role="group"]')
      ?.getBoundingClientRect().bottom ?? 0
  return Math.max(0, header, toolbar)
}

// The start of the paragraph is not comfortably visible between the toolbars and the player.
function isOffScreen(paragraph, bar) {
  const { top } = paragraph.getBoundingClientRect()
  const bottom = (bar?.getBoundingClientRect().top ?? window.innerHeight) - 48
  return top < visibleTop() || top > bottom
}

// Marks exactly one `article [data-p="i"]` with data-audio-active="true" and, while `follow`
// is on and audio is playing, brings it to the middle of the screen when it is off screen.
export function useParagraphHighlight({ active, follow, playing, barRef }) {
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
    if (!paragraph || !isOffScreen(paragraph, barRef.current)) return
    paragraph.scrollIntoView({ block: 'center', behavior: reducedMotion() ? 'auto' : 'smooth' })
  }, [active, follow, playing, barRef])
}
