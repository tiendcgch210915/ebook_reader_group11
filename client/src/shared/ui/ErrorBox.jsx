import { useTranslation } from 'react-i18next'
import { getErrorMessage } from '../i18n/getErrorMessage.js'
import { Button } from './Button.jsx'

// Trạng thái "error": <ErrorBox error={error} onRetry={refetch} />
export function ErrorBox({ error, onRetry }) {
  const { t } = useTranslation()
  return (
    <div
      role="alert"
      className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
    >
      <p>{getErrorMessage(error)}</p>
      {onRetry && (
        <Button variant="secondary" className="mt-2" onClick={onRetry}>
          {t('ui.retry')}
        </Button>
      )}
    </div>
  )
}
