import { useEffect, useState } from 'react'

const CHIP_HEIGHT = 36
const CHIP_HALF_WIDTH = 56
const GAP = 8
const EDGE = 8

// Where the "Explain" chip goes, from window.getSelection().getRangeAt(0).getBoundingClientRect():
// just below the selection (above it when there is no room), kept inside the free band and the
// viewport (and left of the open side drawer: rightInset), and updated on selection changes,
// scroll and resize. The last position is kept while the selection is briefly gone (the chip
// lingers for a tap). null while inactive.
export function useSelectionRect(active, insets, rightInset = 0) {
  const [position, setPosition] = useState(null)
  useEffect(() => {
    if (!active) return
    let frame = 0
    const measure = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        const selection = window.getSelection()
        if (!selection?.rangeCount || selection.isCollapsed) return
        const rect = selection.getRangeAt(0).getBoundingClientRect()
        const bandTop = insets.top + EDGE
        const bandBottom = window.innerHeight - insets.bottom - EDGE
        let top = rect.bottom + GAP
        if (top + CHIP_HEIGHT > bandBottom) top = rect.top - GAP - CHIP_HEIGHT
        top = Math.min(Math.max(top, bandTop), bandBottom - CHIP_HEIGHT)
        const center = rect.left + rect.width / 2
        const left = Math.min(
          Math.max(center, EDGE + CHIP_HALF_WIDTH),
          window.innerWidth - rightInset - EDGE - CHIP_HALF_WIDTH,
        )
        const hidden = rect.bottom < bandTop || rect.top > bandBottom
        setPosition({ top: Math.round(top), left: Math.round(left), hidden })
      })
    }
    measure()
    document.addEventListener('selectionchange', measure)
    window.addEventListener('scroll', measure, { passive: true, capture: true })
    window.addEventListener('resize', measure)
    return () => {
      cancelAnimationFrame(frame)
      document.removeEventListener('selectionchange', measure)
      window.removeEventListener('scroll', measure, { capture: true })
      window.removeEventListener('resize', measure)
    }
  }, [active, insets.top, insets.bottom, rightInset])
  return active ? position : null
}
