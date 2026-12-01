import { useTranslation } from 'react-i18next'

export function ReaderSkeleton() {
  const { t } = useTranslation('reader')
  return (
    <div
      role="status"
      aria-label={t('common:ui.loading')}
      className="mx-auto max-w-2xl space-y-4 py-6 motion-safe:animate-pulse"
    >
      <div className="h-6 w-2/3 rounded bg-slate-300" />
      <div className="h-3 rounded bg-slate-300" />
      <div className="h-3 w-5/6 rounded bg-slate-300" />
    </div>
  )
}
