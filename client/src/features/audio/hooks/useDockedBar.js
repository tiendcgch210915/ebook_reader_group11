import { useLayoutEffect } from 'react'
import { findArticle } from '../lib/article.js'

// Keeps the fixed player bar as wide as the reading column and reserves its height at the end
// of the page (padding-bottom on <body>), so the last lines can scroll above it.
export function useDockedBar(barRef) {
  useLayoutEffect(() => {
    const bar = barRef.current
    const article = findArticle()
    const { body } = document
    const previous = body.style.paddingBottom
    function update() {
      body.style.paddingBottom = `${bar.offsetHeight}px`
      if (article)
        bar.style.setProperty('--audio-column', `${article.getBoundingClientRect().width}px`)
    }
    update()
    const observer = new ResizeObserver(update)
    observer.observe(bar)
    if (article) observer.observe(article)
    return () => {
      observer.disconnect()
      body.style.paddingBottom = previous
    }
  }, [barRef])
}
