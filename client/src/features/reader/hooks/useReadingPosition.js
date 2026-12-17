import { useLayoutEffect, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { TOKEN_KEY } from '../../../shared/api/apiFetch.js'
import { getErrorMessage } from '../../../shared/i18n/getErrorMessage.js'
import { useToast } from '../../../shared/ui/useToast.js'
import { pendingProgress, writeProgress } from '../api.js'

const epsilon = 0.0001

function positionAt(paragraphs, line) {
  for (let index = 0; index < paragraphs.length; index++) {
    const { top, bottom, height } = paragraphs[index].getBoundingClientRect()
    if (top > line) return index
    if (bottom >= line) return index + Math.min(1 - epsilon, (line - top) / Math.max(1, height))
  }
  return Math.max(0, paragraphs.length - epsilon)
}

export function useReadingPosition({
  article,
  toolbar,
  tail,
  bookId,
  chapterNo,
  userId,
  progress,
  fontSize,
}) {
  const client = useQueryClient()
  const { show } = useToast()
  const [initial] = useState(() => ({ progress, token: localStorage.getItem(TOKEN_KEY) }))
  const controls = useRef(null)

  useLayoutEffect(() => {
    const header = document.querySelector('header')
    const bar = toolbar.current
    const audio = bar.querySelector('.audio-bar')
    const text = article.current
    const spacer = tail.current
    const paragraphs = [...text.querySelectorAll('[data-p]')]
    const saved = pendingProgress(userId, bookId) ?? initial.progress
    const resuming = saved?.chapterNo === chapterNo
    let position = resuming ? saved.position : 0
    let lastSent = resuming ? position : null
    let restoredY = null
    let idleTimer
    let intervalTimer
    let lastWriteAt = performance.now()
    let active = false
    let closed = false
    let layout = ''

    function line() {
      return (header?.offsetHeight ?? 0) + bar.offsetHeight + 1
    }
    function dimensions() {
      return [
        window.innerWidth,
        window.innerHeight,
        text.offsetWidth,
        text.offsetHeight,
        line(),
      ].join('/')
    }
    function restore() {
      const top = header?.offsetHeight ?? 0
      bar.style.setProperty('top', top + 'px')
      bar.style.setProperty('--reader-controls-bottom', line() + 'px')
      layout = dimensions()
      // Reserve just enough space after a long chapter to align its final line.
      const naturalHeight = document.documentElement.scrollHeight - spacer.offsetHeight
      const end = paragraphs.at(-1)?.getBoundingClientRect().bottom ?? 0
      const afterText = naturalHeight - (end + window.scrollY)
      const needsTail = paragraphs.length && (naturalHeight > window.innerHeight || position > 0)
      const height = needsTail
        ? Math.max(0, Math.ceil(window.innerHeight - line() - afterText)) + 'px'
        : '0px'
      spacer.style.setProperty('height', height)
      position = paragraphs.length
        ? Math.min(Math.floor(position), paragraphs.length - 1) + (position % 1)
        : 0
      const paragraph = paragraphs[Math.floor(position)]
      // Position zero includes the chapter heading and the space before the first paragraph.
      let y = restoredY ?? 0
      if (position > 0 && paragraph) {
        const rect = paragraph.getBoundingClientRect()
        y = window.scrollY + rect.top - line() + (position % 1) * rect.height
      }
      window.scrollTo({ top: y, behavior: 'instant' })
      restoredY = window.scrollY
    }
    function capture() {
      if (window.scrollY === restoredY) return
      position =
        window.scrollY === 0 ? 0 : positionAt(paragraphs, bar.getBoundingClientRect().bottom + 1)
      restoredY = window.scrollY
    }
    function flush() {
      clearTimeout(idleTimer)
      clearTimeout(intervalTimer)
      intervalTimer = undefined
      if (!active || (lastSent !== null && Math.abs(position - lastSent) < 0.05)) return
      const sent = position
      lastSent = sent
      lastWriteAt = performance.now()
      writeProgress(client, userId, bookId, initial.token, { chapterNo, position: sent }).catch(
        (error) => {
          if (lastSent === sent) lastSent = null
          if (!closed) show(getErrorMessage(error), 'error')
        },
      )
    }
    function onScroll() {
      if (dimensions() !== layout) {
        restore()
        return
      }
      if (!active || window.scrollY === restoredY) return
      capture()
      clearTimeout(idleTimer)
      idleTimer = setTimeout(flush, 1000)
      intervalTimer ??= setTimeout(flush, Math.max(0, 5000 - (performance.now() - lastWriteAt)))
    }
    function relayout() {
      if (dimensions() !== layout) restore()
    }
    function leave() {
      if (dimensions() === layout) capture()
      flush()
    }
    function visibility() {
      if (document.visibilityState === 'hidden') leave()
    }

    restore()
    controls.current = { capture, relayout }
    // StrictMode disposes its probe mount before this microtask can publish a write.
    queueMicrotask(() => {
      if (closed) return
      active = true
      if (!resuming) flush()
    })
    const observer = new ResizeObserver(relayout)
    for (const el of [header, bar, audio, text]) if (el) observer.observe(el)
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', relayout)
    window.addEventListener('pagehide', leave)
    document.addEventListener('visibilitychange', visibility)
    return () => {
      closed = true
      leave()
      controls.current = null
      observer.disconnect()
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', relayout)
      window.removeEventListener('pagehide', leave)
      document.removeEventListener('visibilitychange', visibility)
    }
  }, [article, toolbar, tail, bookId, chapterNo, userId, initial, client, show])

  useLayoutEffect(() => {
    controls.current?.relayout()
  }, [fontSize])
  return () => controls.current?.capture()
}
