import { useTranslation } from 'react-i18next'

export function LibrarySkeleton() {
  const { t } = useTranslation('library')
  return (
    <div
      role="status"
      aria-label={t('common:ui.loading')}
      className="grid gap-3 motion-safe:animate-pulse sm:grid-cols-2"
    >
      {[0, 1, 2, 3].map((item) => (
        <div key={item} className="space-y-3 rounded-xl border border-slate-200 bg-white p-5">
          <div className="h-4 w-2/3 rounded bg-slate-200" />
          <div className="h-3 w-1/3 rounded bg-slate-200" />
        </div>
      ))}
    </div>
  )
}
