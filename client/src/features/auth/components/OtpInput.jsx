import { useCallback, useRef } from 'react'
import { useTranslation } from 'react-i18next'

const digitCount = 6

export function OtpInput({
  value,
  onChange,
  onComplete,
  labelledBy,
  describedBy,
  disabled,
  invalid,
  focusFirst,
}) {
  const { t } = useTranslation('auth')
  const inputs = useRef([])
  const digits = value.padEnd(digitCount, ' ').split('')

  const firstInputRef = useCallback(
    (element) => {
      inputs.current[0] = element
      if (element && focusFirst && !disabled) element.focus()
    },
    [disabled, focusFirst],
  )

  function focus(index) {
    inputs.current[index]?.focus()
  }

  function write(index, numeric) {
    const start = numeric.length >= digitCount ? 0 : index
    const replacement = numeric.slice(0, digitCount - start) || ' '
    const next = [...digits]
    next.splice(start, replacement.length, ...replacement)
    const nextCode = next.join('')
    onChange(nextCode)
    if (/^\d{6}$/.test(nextCode)) onComplete(nextCode)
    else if (numeric) focus(Math.min(start + replacement.length, digitCount - 1))
  }

  function handleKey(event, index) {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault()
      focus(index + (event.key === 'ArrowLeft' ? -1 : 1))
    }
    if (event.key === 'Backspace') {
      event.preventDefault()
      const previous = Math.max(index - 1, 0)
      write(digits[index] === ' ' ? previous : index, '')
      focus(previous)
    }
  }

  return (
    <div
      role="group"
      aria-labelledby={labelledBy}
      className="grid grid-cols-[repeat(6,minmax(44px,1fr))] gap-1 sm:gap-2"
    >
      {digits.map((digit, index) => (
        <input
          key={index}
          ref={
            index === 0
              ? firstInputRef
              : (element) => {
                  inputs.current[index] = element
                }
          }
          type="text"
          inputMode="numeric"
          autoComplete={index === 0 ? 'one-time-code' : 'off'}
          value={digit.trim()}
          disabled={disabled}
          aria-label={t('verify.digit', { number: index + 1 })}
          aria-invalid={invalid}
          aria-describedby={describedBy}
          onFocus={(event) => event.currentTarget.select()}
          onChange={(event) => {
            const numeric = event.target.value.replace(/\D/g, '')
            write(index, numeric.length >= digitCount ? numeric : numeric.slice(-1))
          }}
          onKeyDown={(event) => handleKey(event, index)}
          onPaste={(event) => {
            event.preventDefault()
            const pasted = event.clipboardData.getData('text').replace(/\D/g, '')
            if (pasted) write(index, pasted)
          }}
          className={`h-11 min-w-0 w-full rounded-lg border bg-white text-center text-lg font-semibold outline-none focus:ring-2 focus:ring-indigo-500 disabled:bg-slate-50 ${invalid ? 'border-red-500' : 'border-slate-300'}`}
        />
      ))}
    </div>
  )
}
