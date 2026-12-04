import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { shelfFormSchema, shelfStatus } from '../schemas.js'

export function ShelfStatusSelect({ value, onChange, disabled, emptyLabel }) {
  const { t } = useTranslation('library')
  const { register, handleSubmit } = useForm({
    resolver: zodResolver(shelfFormSchema),
    values: { status: value },
  })
  return (
    <form
      onChange={handleSubmit(({ status }) => onChange(status))}
      onSubmit={(event) => event.preventDefault()}
    >
      <label className="inline-flex max-w-full flex-wrap items-center gap-2 text-sm font-medium text-slate-700">
        {t('shelf.status')}
        <select
          {...register('status')}
          value={value}
          disabled={disabled}
          className="max-w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 focus-visible:outline-indigo-600 disabled:opacity-60"
        >
          {emptyLabel && <option value="">{emptyLabel}</option>}
          {shelfStatus.options.map((status) => (
            <option key={status} value={status}>
              {t(`status.${status}`)}
            </option>
          ))}
        </select>
      </label>
    </form>
  )
}
