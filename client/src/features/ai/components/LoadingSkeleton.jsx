import { useTranslation } from 'react-i18next'
import { useElapsed } from '../hooks/useElapsed.js'

// Placeholder lines while the AI works; with startedAt it also counts the seconds.
export function LoadingSkeleton({ startedAt }) {
  const { t } = useTranslation('ai')
  const seconds = useElapsed(startedAt)
  return (
    <div role="status" className="space-y-2 py-1">
      <span className="sr-only">{t('loading.working')}</span>
      <div aria-hidden="true" className="space-y-2">
        <div className="ai-skeleton w-11/12" />
        <div className="ai-skeleton w-full" />
        <div className="ai-skeleton w-8/12" />
      </div>
      {startedAt ? (
        <p aria-hidden="true" className="ai-muted text-xs tabular-nums">
          {t('loading.elapsed', { seconds })}
        </p>
      ) : null}
    </div>
  )
}
