import { useEffect, useRef, useState } from 'react'
import { selectedPassage } from '../lib/passages.js'

export function useArticleSelection(article, source, { bookId, chapterId, chapterNo }) {
  const [selection, setSelection] = useState(null)
  const actions = useRef(null)

  useEffect(() => {
    let pressing = false
    let releaseTimer

    function update() {
      if (pressing || actions.current?.contains(document.activeElement)) return
      const native = window.getSelection()
      const range = native?.rangeCount && !native.isCollapsed ? native.getRangeAt(0) : null
      const text = article.current
      const passage =
        range &&
        text?.contains(range.commonAncestorContainer) &&
        selectedPassage(text, source, range)
      setSelection(
        passage
          ? { range: range.cloneRange(), passage: { ...passage, bookId, chapterId, chapterNo } }
          : null,
      )
    }

    function startPress(event) {
      clearTimeout(releaseTimer)
      pressing = Boolean(actions.current?.contains(event.target))
    }

    function endPress() {
      if (!pressing) return
      // The click follows pointerup. Keep the copied passage until that click can use it.
      releaseTimer = setTimeout(() => {
        pressing = false
        update()
      }, 0)
    }

    function onFocusOut(event) {
      if (actions.current?.contains(event.target)) queueMicrotask(update)
    }

    function onKeyDown(event) {
      const group = actions.current
      if (!group || group.style.visibility === 'hidden') return
      const active = document.activeElement
      if (event.key === 'Escape' && (active === article.current || group.contains(active))) {
        event.preventDefault()
        window.getSelection()?.removeAllRanges()
        setSelection(null)
        article.current?.focus({ preventScroll: true })
      }
      if (
        event.key === 'Tab' &&
        !event.shiftKey &&
        (active === document.body || active === article.current)
      ) {
        event.preventDefault()
        group.querySelector('button')?.focus({ preventScroll: true })
      }
    }
    document.addEventListener('selectionchange', update)
    document.addEventListener('pointerdown', startPress, true)
    document.addEventListener('pointerup', endPress, true)
    document.addEventListener('pointercancel', endPress, true)
    document.addEventListener('focusout', onFocusOut)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      clearTimeout(releaseTimer)
      document.removeEventListener('selectionchange', update)
      document.removeEventListener('pointerdown', startPress, true)
      document.removeEventListener('pointerup', endPress, true)
      document.removeEventListener('pointercancel', endPress, true)
      document.removeEventListener('focusout', onFocusOut)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [article, source, bookId, chapterId, chapterNo])

  return {
    actions,
    selection,
    clear() {
      window.getSelection()?.removeAllRanges()
      setSelection(null)
    },
  }
}
