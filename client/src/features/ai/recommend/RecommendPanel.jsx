import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { getErrorMessage } from '../../../shared/i18n/getErrorMessage.js'
import { Button, ErrorBox } from '../../../shared/ui/index.js'
import { useAiStatus, useRecommend } from '../api.js'
import { MoodStars } from './MoodStars.jsx'
import { RecommendTurn } from './RecommendTurn.jsx'
import '../ai.css'

function beginTurn(request, retryId) {
  const started = Date.now()
  return { id: retryId ?? started, started, request }
}

export function RecommendPanel({ open, onClose }) {
  const { t, i18n } = useTranslation('ai')
  const title = useId()
  const dialog = useRef(null)
  const thread = useRef(null)
  const sending = useRef(false)
  const [mood, setMood] = useState(null)
  const [draft, setDraft] = useState('')
  const [turns, setTurns] = useState([])
  const status = useAiStatus()
  const mutation = useRecommend()
  const disabled = status.data?.enabled === false
  const busy = mutation.isPending || disabled || !status.data
  const last = turns.at(-1)
  const newestOk = turns.findLast((turn) => turn.result?.status === 'ok')
  const minutes = Math.max(1, Math.ceil((status.data?.resetInSec ?? 0) / 60))

  useLayoutEffect(() => {
    const el = dialog.current
    if (!open) return
    const trigger = document.activeElement
    el.showModal()
    const star = el.querySelector('[role=radio][tabindex="0"]:enabled')
    star?.focus()
    return () => {
      el.close()
      trigger?.focus({ preventScroll: true })
    }
  }, [open])
  const { refetch } = status
  useEffect(() => {
    if (open) refetch({ cancelRefetch: false })
  }, [open, refetch])
  useEffect(() => {
    if (open && thread.current) thread.current.scrollTop = thread.current.scrollHeight
  }, [open, turns])

  async function send(request, retryId) {
    if (busy || sending.current) return
    sending.current = true
    const turn = beginTurn(request, retryId)
    const { id } = turn
    setTurns((prev) =>
      retryId ? prev.map((item) => (item.id === id ? turn : item)) : [...prev, turn],
    )
    let answer
    try {
      answer = { result: await mutation.mutateAsync(request) }
    } catch (error) {
      const key = 'errors.' + error.code
      const localized = i18n.exists(key, { lng: request.lang, ns: i18n.options.ns })
      answer = {
        error,
        errorMessage: localized
          ? t(key, { lng: request.lang, ns: i18n.options.ns })
          : getErrorMessage(error),
      }
    } finally {
      sending.current = false
    }
    setTurns((prev) => prev.map((item) => (item.id === id ? { ...turn, ...answer } : item)))
  }
  function submit(message) {
    if (!mood || busy) return
    setDraft('')
    send({ mood, message: message.trim(), lang: i18n.language, excludeBookIds: [] })
  }
  function others(request) {
    const ids = turns.flatMap((turn) => turn.result?.items.map(({ book }) => book.id) ?? [])
    send({ ...request, lang: i18n.language, excludeBookIds: [...new Set(ids)].slice(-30) })
  }
  function reset() {
    setTurns([])
    setMood(null)
    setDraft('')
    dialog.current.querySelector('[data-rating="1"]')?.focus()
  }
  function onFollow() {
    if (window.matchMedia('(width < 640px)').matches) onClose()
  }
  const group = mood < 3 ? 'low' : mood === 3 ? 'middle' : 'high'
  const announcement =
    last?.result &&
    t('recommend.' + (last.result.status === 'ok' ? 'found' : last.result.status), {
      lng: last.request.lang,
      count: last.result.items.length,
    })

  return (
    <dialog
      ref={dialog}
      aria-labelledby={title}
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      onClick={(e) => {
        if (e.target === dialog.current && e.clientX < dialog.current.getBoundingClientRect().left)
          onClose()
      }}
      onKeyDown={(e) => {
        if (e.key !== 'Tab') return
        const nodes = [
          ...dialog.current.querySelectorAll(
            'button:enabled:not([tabindex="-1"]), a[href], textarea:enabled',
          ),
        ]
        const dest =
          e.shiftKey && e.target === nodes[0]
            ? nodes.at(-1)
            : !e.shiftKey && e.target === nodes.at(-1)
              ? nodes[0]
              : null
        if (dest) {
          e.preventDefault()
          dest.focus()
        }
      }}
      className="ai-ui fixed inset-x-0 top-auto bottom-0 m-0 h-[85dvh] max-h-none w-full max-w-none flex-col overflow-auto rounded-t-2xl border border-(--ai-rule) bg-(--ai-surface) text-sm shadow-2xl scheme-light-dark [[style*=color-scheme]_&]:[color-scheme:inherit] open:flex backdrop:bg-black/25 sm:inset-y-0 sm:right-0 sm:left-auto sm:h-dvh sm:w-[420px] sm:rounded-none"
    >
      <header className="flex shrink-0 items-start justify-between gap-2 border-b border-(--ai-rule) p-4">
        <div>
          <h2 id={title} className="text-lg font-bold">
            {t('recommend.title')}
          </h2>
          {status.data?.enabled && (
            <p className="text-xs text-(--ai-muted)">
              {t('drawer.left', {
                left: Math.max(0, status.data.limitPerHour - status.data.usedThisHour),
                limit: status.data.limitPerHour,
              })}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={reset}
          className="rounded py-1 text-xs font-semibold text-(--ai-accent)"
        >
          {t('recommend.newChat')}
        </button>
        <button
          type="button"
          aria-label={t('recommend.close')}
          title={t('recommend.close')}
          onClick={onClose}
          className="size-8 shrink-0 rounded text-xl"
        >
          ×
        </button>
      </header>
      {status.isError && <ErrorBox error={status.error} onRetry={refetch} />}
      {disabled && (
        <p role="status" className="m-3 rounded bg-(--ai-raised) p-3">
          {t('drawer.notConfigured')}
        </p>
      )}
      <MoodStars mood={mood} onChange={setMood} disabled={disabled} />
      <div
        ref={thread}
        className="min-h-24 flex-1 space-y-3 overflow-y-auto overscroll-contain px-4 pb-2"
      >
        {turns.map((turn) => (
          <RecommendTurn
            key={turn.id}
            turn={turn}
            busy={busy}
            minutes={minutes}
            other={turn === newestOk}
            onOthers={() => others(turn.request)}
            onRetry={() => send(turn.request, turn.id)}
            onFollow={onFollow}
          />
        ))}
      </div>
      <span aria-live="polite" lang={last?.request.lang} className="sr-only">
        {announcement}
      </span>
      {mood && (
        <div className="shrink-0 space-y-2 border-t border-(--ai-rule) px-4 pt-3">
          <div className="grid grid-cols-2 gap-1.5">
            {t('recommend.quick.' + group, { returnObjects: true }).map((option) => (
              <button
                key={option}
                type="button"
                disabled={busy}
                onClick={() => submit(option)}
                className="rounded-lg border border-(--ai-rule) bg-(--ai-raised) px-2 py-1.5 text-left text-xs hover:border-(--ai-accent) disabled:opacity-60"
              >
                {option}
              </button>
            ))}
          </div>
          <form
            className="flex items-end gap-2"
            onSubmit={(e) => {
              e.preventDefault()
              submit(draft)
            }}
          >
            <textarea
              rows={1}
              maxLength={500}
              value={draft}
              disabled={disabled}
              placeholder={t('recommend.placeholder')}
              aria-label={t('recommend.placeholder')}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (
                  e.key === 'Enter' &&
                  !e.shiftKey &&
                  !e.nativeEvent.isComposing &&
                  e.nativeEvent.keyCode !== 229
                ) {
                  e.preventDefault()
                  submit(draft)
                }
              }}
              className="field-sizing-content max-h-[6.25rem] min-h-10 min-w-0 flex-1 resize-none rounded-lg border border-(--ai-rule) bg-(--ai-surface) px-2 py-2 leading-5"
            />
            <Button type="submit" disabled={busy}>
              {t('recommend.send')}
            </Button>
          </form>
          {draft.length > 400 && (
            <p className="text-right text-xs">{t('ask.counter', { n: draft.length, max: 500 })}</p>
          )}
        </div>
      )}
      <p className="shrink-0 px-4 py-3 text-xs leading-snug text-(--ai-muted)">
        {t('recommend.footer')}
      </p>
    </dialog>
  )
}
