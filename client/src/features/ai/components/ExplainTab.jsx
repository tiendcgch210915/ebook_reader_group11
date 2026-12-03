import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button, useToast } from '../../../shared/ui/index.js'
import { plainText } from '../lib/text.js'
import { AiError } from './AiError.jsx'
import { LoadingSkeleton } from './LoadingSkeleton.jsx'

const MODES = ['explain', 'keyIdeas', 'translate']

// The selected text, clamped to 4 lines with a More/Less toggle when it is longer.
function Quote({ text }) {
  const { t } = useTranslation('ai')
  const box = useRef(null)
  const [expanded, setExpanded] = useState(false)
  const [overflowing, setOverflowing] = useState(false)
  useEffect(() => {
    const element = box.current
    const observer = new ResizeObserver(() =>
      setOverflowing(element.scrollHeight > element.clientHeight + 1),
    )
    observer.observe(element)
    return () => observer.disconnect()
  }, [])
  return (
    <figure className="space-y-1">
      <figcaption className="ai-label">{t('explain.selected')}</figcaption>
      <blockquote
        ref={box}
        className={`ai-quote whitespace-pre-line ${expanded ? '' : 'line-clamp-4'}`}
      >
        {text}
      </blockquote>
      {(overflowing || expanded) && (
        <button
          type="button"
          className="ai-link"
          aria-expanded={expanded}
          onClick={() => setExpanded((value) => !value)}
        >
          {expanded ? t('explain.less') : t('explain.more')}
        </button>
      )}
    </figure>
  )
}

// Explain tab: the snapshot of the selection, the three modes and the answer of the last one.
export function ExplainTab({ snapshot, request, query, run, enabled, status }) {
  const { t } = useTranslation('ai')
  const { show } = useToast()
  if (!snapshot)
    return (
      <div className="ai-empty">
        <p className="font-medium">{t('explain.hint')}</p>
        <p className="ai-muted text-sm">{t('explain.hintMore')}</p>
      </div>
    )

  const current = request?.text === snapshot ? request : null
  const busy = Boolean(current) && query.isFetching
  const answer = current && query.data ? plainText(query.data.answer) : ''
  const copy = () =>
    navigator.clipboard.writeText(answer).then(
      () => show(t('explain.copied'), 'success'),
      () => show(t('explain.copyFailed'), 'error'),
    )

  return (
    <div className="space-y-4">
      <Quote key={snapshot} text={snapshot} />
      <div role="group" aria-label={t('explain.modes.label')} className="flex flex-wrap gap-2">
        {MODES.map((mode) => (
          <Button
            key={mode}
            variant={current?.mode === mode ? 'primary' : 'secondary'}
            className="ai-btn"
            aria-pressed={current?.mode === mode}
            data-ai-focus={mode === 'explain' ? 'explain' : undefined}
            disabled={!enabled || busy}
            loading={busy && current?.mode === mode}
            onClick={() => run(mode)}
          >
            {t(`explain.modes.${mode}`)}
          </Button>
        ))}
      </div>
      {current && (
        <section aria-busy={busy} className="space-y-2">
          <h3 className="sr-only">{t('explain.result')}</h3>
          {busy && !query.data ? (
            <LoadingSkeleton startedAt={current.at} />
          ) : query.isError ? (
            <AiError error={query.error} status={status} onRetry={() => run(current.mode)} />
          ) : query.data ? (
            <>
              <p className="ai-answer">{answer}</p>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="ai-muted text-xs">
                  {t('explain.answeredBy', { model: query.data.model })}
                </span>
                <Button variant="secondary" className="ai-btn" onClick={copy}>
                  {t('explain.copy')}
                </Button>
              </div>
            </>
          ) : null}
        </section>
      )}
    </div>
  )
}
