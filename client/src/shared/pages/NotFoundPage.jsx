import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { EmptyState } from '../ui/index.js'

export function NotFoundPage() {
  const { t } = useTranslation()
  return (
    <EmptyState
      title={t('pages.notFound')}
      description={t('pages.notFoundDescription')}
      action={
        <Link to="/" className="text-sm font-medium text-indigo-600 hover:underline">
          {t('ui.home')}
        </Link>
      }
    />
  )
}
