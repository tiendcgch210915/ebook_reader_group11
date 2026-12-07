import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'

const ratings = [1, 2, 3, 4, 5]

export function MoodStars({ mood, onChange, disabled }) {
  const { t } = useTranslation('ai')
  const id = useId()
  const [hover, setHover] = useState(null)
  const [focus, setFocus] = useState(null)
  const preview = hover ?? focus ?? mood
  function move(event, n) {
    const next = {
      ArrowLeft: ((n + 3) % 5) + 1,
      ArrowDown: ((n + 3) % 5) + 1,
      ArrowRight: (n % 5) + 1,
      ArrowUp: (n % 5) + 1,
      Home: 1,
      End: 5,
    }[event.key]
    if (!next) return
    event.preventDefault()
    onChange(next)
    event.currentTarget.parentElement.querySelector(`[data-rating="${next}"]`).focus()
  }
  return (
    <div className="px-4 py-3">
      <p className="font-semibold" id={id}>
        {t('recommend.question')}
      </p>
      <div className="flex flex-wrap items-center gap-x-2">
        <div
          role="radiogroup"
          aria-labelledby={id}
          className="flex"
          onMouseLeave={() => setHover(null)}
          onBlur={() => setFocus(null)}
        >
          {ratings.map((n) => (
            <button
              key={n}
              data-rating={n}
              type="button"
              role="radio"
              aria-checked={mood === n}
              aria-label={t('recommend.rating', { count: n, label: t(`recommend.moods.${n - 1}`) })}
              tabIndex={n === (mood ?? 1) ? 0 : -1}
              disabled={disabled}
              onFocus={() => setFocus(n)}
              onMouseEnter={() => setHover(n)}
              onClick={() => onChange(n)}
              onKeyDown={(e) => move(e, n)}
              className="grid size-9 place-items-center rounded text-[light-dark(#92400e,#fbbf24)] disabled:opacity-50"
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                className="size-7"
                stroke="currentColor"
                strokeWidth="1.6"
                fill={n <= preview ? 'currentColor' : 'none'}
              >
                <path d="m12 2.8 2.8 5.7 6.3.9-4.55 4.45 1.08 6.27L12 17.16l-5.63 2.96 1.08-6.27L2.9 9.4l6.3-.9Z" />
              </svg>
            </button>
          ))}
        </div>
        {mood && (
          <span className="text-sm">
            {t('recommend.selection', { n: mood, label: t(`recommend.moods.${mood - 1}`) })}
          </span>
        )}
      </div>
      {!mood && <p className="text-sm text-(--ai-muted)">{t('recommend.hint')}</p>}
    </div>
  )
}
