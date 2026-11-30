import { useState } from 'react'
import { useTranslation } from 'react-i18next'

export function Input({
  label,
  error,
  id,
  ref,
  type,
  className = '',
  'aria-describedby': describedBy,
  ...props
}) {
  const { t } = useTranslation()
  const [visible, setVisible] = useState(false)
  const inputId = id ?? props.name
  const isPassword = type === 'password'
  const errorId = error && inputId ? `${inputId}-error` : undefined
  return (
    <div className="space-y-1">
      {label && (
        <label htmlFor={inputId} className="block text-sm font-medium text-slate-700">
          {label}
        </label>
      )}
      <div className="flex items-stretch gap-2">
        <input
          id={inputId}
          ref={ref}
          type={isPassword && visible ? 'text' : type}
          aria-invalid={Boolean(error)}
          aria-describedby={[describedBy, errorId].filter(Boolean).join(' ') || undefined}
          className={`min-w-0 w-full rounded-lg border px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-indigo-500 ${error ? 'border-red-500' : 'border-slate-300'} ${className}`}
          {...props}
        />
        {isPassword && (
          <button
            type="button"
            aria-controls={inputId}
            className="shrink-0 rounded-lg px-2 text-sm font-medium text-indigo-700 hover:bg-indigo-50"
            onClick={() => setVisible(!visible)}
          >
            {t(visible ? 'ui.hidePassword' : 'ui.showPassword')}
          </button>
        )}
      </div>
      {error && (
        <p id={errorId} className="text-sm text-red-600">
          {t(error, { defaultValue: error })}
        </p>
      )}
    </div>
  )
}
