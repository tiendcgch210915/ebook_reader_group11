import { useTranslation } from 'react-i18next'
import { useAuth } from '../../../shared/auth/useAuth.js'
import { Button, EmptyState, ErrorBox } from '../../../shared/ui/index.js'
import { useChapterSummary } from '../api.js'
import { plainText } from '../lib/text.js'
import { AiError } from './AiError.jsx'
import { LoadingSkeleton } from './LoadingSkeleton.jsx'

// Summary tab: the shared cached summary (free), or a button that makes it (1 request).
// Admins can regenerate it (force: true).
export function SummaryTab({ chapterId, mutation, language, enabled, status }) {
  const { t } = useTranslation('ai')
  const { isAdmin } = useAuth()
  const summary = useChapterSummary(chapterId)
  const summarize = (force) => mutation.mutate({ force, lang: language })

  if (mutation.isPending) return <LoadingSkeleton startedAt={mutation.submittedAt} />
  if (summary.isPending) return <LoadingSkeleton />
  if (summary.isError) return <ErrorBox error={summary.error} onRetry={summary.refetch} />

  const data = summary.data
  const date = data
    ? new Intl.DateTimeFormat(language, { dateStyle: 'medium' }).format(new Date(data.createdAt))
    : ''
  return (
    <div className="space-y-4">
      {mutation.isError && <AiError error={mutation.error} status={status} />}
      {data ? (
        <div className="space-y-4">
          <section className="space-y-1">
            <h3 className="ai-label">{t('summary.overview')}</h3>
            <p className="ai-answer">{plainText(data.overview)}</p>
          </section>
          <section className="space-y-1">
            <h3 className="ai-label">{t('summary.keyPoints')}</h3>
            <ul className="ai-points">
              {data.keyPoints.map((point, index) => (
                <li key={index}>{plainText(point)}</li>
              ))}
            </ul>
          </section>
          <p className="ai-muted text-xs">{t('summary.meta', { date })}</p>
          {isAdmin && (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="secondary"
                className="ai-btn"
                disabled={!enabled}
                onClick={() => summarize(true)}
              >
                {t('summary.regenerate')}
              </Button>
              <span className="ai-muted text-xs">{t('summary.costsOne')}</span>
            </div>
          )}
        </div>
      ) : (
        <div className="ai-emptystate">
          <EmptyState
            title={t('summary.none')}
            description={t('summary.noneHint')}
            action={
              <div className="mt-2 flex flex-col items-center gap-1">
                <Button
                  className="ai-btn ai-btn-primary"
                  disabled={!enabled}
                  onClick={() => summarize(false)}
                >
                  {t('summary.summarize')}
                </Button>
                <span className="ai-muted text-xs">{t('summary.costsOne')}</span>
              </div>
            }
          />
        </div>
      )}
    </div>
  )
}
