import { useEffect, useState } from 'react'
import { readerBand, toolbarElement } from '../lib/reader.js'

const same = (a, b) => a.top === b.top && a.bottom === b.bottom

// { top, bottom } of the free band between the sticky header/toolbar and F5's audio bar, kept
// up to date on scroll (the toolbar sticks after a few pixels), resize and size changes.
export function useReaderInsets() {
  const [insets, setInsets] = useState({ top: 0, bottom: 0 })
  useEffect(() => {
    let frame = 0
    const update = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        const next = readerBand()
        setInsets((previous) => (same(previous, next) ? previous : next))
      })
    }
    update()
    const observer = new ResizeObserver(update)
    const watched = [
      document.querySelector('header'),
      toolbarElement(),
      document.querySelector('.audio-bar'),
    ]
    for (const element of watched) if (element) observer.observe(element)
    window.addEventListener('scroll', update, { passive: true })
    window.addEventListener('resize', update)
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      window.removeEventListener('scroll', update)
      window.removeEventListener('resize', update)
    }
  }, [])
  return insets
}
