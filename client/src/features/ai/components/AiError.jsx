import { useTranslation } from 'react-i18next'
import { ErrorBox } from '../../../shared/ui/index.js'

// AI errors are translated by code (ErrorBox → getErrorMessage → ai:errors.AI_*). The per-user
// limit also says when to come back, from the status resetInSec.
export function AiError({ error, status, onRetry }) {
  const { t } = useTranslation('ai')
  if (error?.code === 'AI_RATE_LIMITED') {
    const minutes = Math.max(1, Math.ceil((status?.resetInSec ?? 0) / 60))
    return (
      <p role="alert" className="ai-alert">
        {t('rateLimited', { minutes })}
      </p>
    )
  }
  return <ErrorBox error={error} onRetry={onRetry} />
}
