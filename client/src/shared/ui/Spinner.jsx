import { useTranslation } from 'react-i18next'

const sizes = { sm: 'h-4 w-4 border-2', md: 'h-8 w-8 border-4' }

export function Spinner({ size = 'md', label }) {
  const { t } = useTranslation()
  return (
    <span
      role="status"
      aria-label={label ?? t('ui.loading')}
      className="inline-flex items-center justify-center"
    >
      <span
        className={`${sizes[size]} animate-spin rounded-full border-slate-300 border-t-indigo-600`}
      />
    </span>
  )
}
