import { useLayoutEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '../../../shared/ui/index.js'
import { useArticleSelection } from '../hooks/useArticleSelection.js'

const edge = 8
const gap = 8

export function SelectionToolbar({ article, controls, source, context, onExplain, onNote }) {
  const { t } = useTranslation('reader')
  const { actions, selection, clear } = useArticleSelection(article, source, context)

  useLayoutEffect(() => {
    if (!selection) return
    const group = actions.current
    const viewport = window.visualViewport
    let frame

    function position() {
      const viewportTop = viewport?.offsetTop ?? 0
      const viewportLeft = viewport?.offsetLeft ?? 0
      const top = Math.max(controls.current.getBoundingClientRect().bottom, viewportTop) + edge
      const bottom = viewportTop + (viewport?.height ?? window.innerHeight) - edge
      const left = viewportLeft + edge
      const right = viewportLeft + (viewport?.width ?? document.documentElement.clientWidth) - edge
      let first
      let last
      for (const rect of selection.range.getClientRects()) {
        if (rect.width && rect.bottom >= top && rect.top <= bottom) {
          first ??= rect
          last = rect
        }
      }
      const visible = last && bottom - top >= group.offsetHeight
      group.style.setProperty('visibility', visible ? 'visible' : 'hidden')
      if (!visible) return
      const below = last.bottom + gap + group.offsetHeight <= bottom
      const anchor = below ? last : first
      const y = below ? anchor.bottom + gap : anchor.top - gap - group.offsetHeight
      const x = anchor.left + (anchor.width - group.offsetWidth) / 2
      group.style.setProperty('top', Math.max(top, Math.min(y, bottom - group.offsetHeight)) + 'px')
      group.style.setProperty('left', Math.max(left, Math.min(x, right - group.offsetWidth)) + 'px')
    }

    function update() {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(position)
    }

    position()
    const observer = new ResizeObserver(update)
    for (const element of [group, article.current, controls.current]) observer.observe(element)
    window.addEventListener('scroll', update, { passive: true })
    window.addEventListener('resize', update)
    viewport?.addEventListener('resize', update)
    viewport?.addEventListener('scroll', update)
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      window.removeEventListener('scroll', update)
      window.removeEventListener('resize', update)
      viewport?.removeEventListener('resize', update)
      viewport?.removeEventListener('scroll', update)
    }
  }, [actions, article, controls, selection])

  if (!selection) return null
  function actOnPassage(action) {
    const { passage } = selection
    clear()
    action(passage)
  }

  const button =
    'min-h-11 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-indigo-500'
  return (
    <div
      ref={actions}
      role="group"
      aria-label={t('selectionActions')}
      className="reader-selection fixed z-30 flex touch-manipulation gap-1 rounded-xl border p-1 shadow-md"
      onMouseDown={(event) => event.preventDefault()}
    >
      <Button className={button} onClick={() => actOnPassage(onExplain)}>
        {t('ai:chip.text')}
      </Button>
      <Button variant="secondary" className={button} onClick={() => actOnPassage(onNote)}>
        {t('library:notes.action')}
      </Button>
    </div>
  )
}
