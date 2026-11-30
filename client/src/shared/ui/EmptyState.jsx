// Trạng thái "empty": <EmptyState title="Chưa có sách" description="…" action={<Button>…</Button>} />
import { useTranslation } from 'react-i18next'

export function EmptyState({ title, description, action }) {
  const { t } = useTranslation()
  return (
    <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
      <h2 className="text-lg font-semibold text-slate-800">{title ?? t('ui.empty')}</h2>
      {description && <p className="max-w-md text-sm text-slate-500">{description}</p>}
      {action}
    </div>
  )
}
