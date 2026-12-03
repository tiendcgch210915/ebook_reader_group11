import { useId } from 'react'
import { useTranslation } from 'react-i18next'
import { RATES } from '../lib/prefs.js'

const paths = {
  play: (
    <path
      d="M8 5.5v13a1 1 0 0 0 1.5.86l10.4-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5Z"
      fill="currentColor"
    />
  ),
  pause: (
    <g fill="currentColor">
      <rect x="6.5" y="5" width="4" height="14" rx="1.2" />
      <rect x="13.5" y="5" width="4" height="14" rx="1.2" />
    </g>
  ),
  back: (
    <g
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3" />
      <path d="M4.5 3.8v3.5H8" />
    </g>
  ),
  forward: (
    <g
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3" />
      <path d="M19.5 3.8v3.5H16" />
    </g>
  ),
  previous: (
    <g fill="currentColor">
      <rect x="5" y="5.5" width="2.4" height="13" rx="1" />
      <path d="M18.5 6.2v11.6a.9.9 0 0 1-1.4.75L9.2 12.75a.9.9 0 0 1 0-1.5l7.9-5.8a.9.9 0 0 1 1.4.75Z" />
    </g>
  ),
  next: (
    <g fill="currentColor">
      <rect x="16.6" y="5.5" width="2.4" height="13" rx="1" />
      <path d="M5.5 6.2v11.6a.9.9 0 0 0 1.4.75l7.9-5.8a.9.9 0 0 0 0-1.5L6.9 5.45a.9.9 0 0 0-1.4.75Z" />
    </g>
  ),
  follow: (
    <g fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
      <path d="M4 6h16M4 18h11" />
      <rect x="3" y="9.6" width="18" height="4.8" rx="1.4" fill="currentColor" fillOpacity=".22" />
      <path d="M6 12h12" />
    </g>
  ),
}

export function Icon({ name }) {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false">
      {paths[name]}
    </svg>
  )
}

export function IconButton({ icon, label, primary = false, ...props }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={primary ? 'audio-btn audio-btn-primary' : 'audio-btn'}
      {...props}
    >
      <Icon name={icon} />
    </button>
  )
}

// ±15 s: the arrow icon with the number in it.
export function SkipButton({ direction, label, ...props }) {
  return (
    <button type="button" aria-label={label} title={label} className="audio-btn" {...props}>
      <span className="audio-skip" aria-hidden="true">
        <Icon name={direction} />
        <span>15</span>
      </span>
    </button>
  )
}

export function SpeedSelect({ rate, onChange }) {
  const { t, i18n } = useTranslation('audio')
  const id = useId()
  const number = new Intl.NumberFormat(i18n.language, { maximumFractionDigits: 2 })
  return (
    <>
      <label htmlFor={id} className="sr-only">
        {t('player.speed')}
      </label>
      <select
        id={id}
        className="audio-select"
        value={rate}
        title={t('player.speed')}
        onChange={(event) => onChange(Number(event.target.value))}
      >
        {RATES.map((value) => (
          <option key={value} value={value}>
            {t('player.speedValue', { n: number.format(value) })}
          </option>
        ))}
      </select>
    </>
  )
}

export function FollowToggle({ on, onChange }) {
  const { t } = useTranslation('audio')
  return (
    <button
      type="button"
      className="audio-toggle"
      aria-pressed={on}
      title={t('player.follow')}
      onClick={() => onChange(!on)}
    >
      <Icon name="follow" />
      <span className="max-sm:sr-only">{t('player.follow')}</span>
    </button>
  )
}

const percent = (value, total) => `${total > 0 ? Math.min(100, (value / total) * 100) : 0}%`

// The seek slider doubles as a ruler of the chapter: one tick where each paragraph starts and a
// tint over the paragraph being read, matching the highlight in the text.
export function ParagraphRuler({ duration, time, starts, active, onSeek, label, valueText }) {
  const from = active >= 0 ? starts[active] : null
  const to = active >= 0 ? (starts[active + 1] ?? duration) : null
  return (
    <div className="audio-ruler">
      <div className="audio-ruler-track" aria-hidden="true">
        {from !== null && duration > 0 && (
          <span
            className="audio-ruler-active"
            style={{ left: percent(from, duration), width: percent(to - from, duration) }}
          />
        )}
        <span className="audio-ruler-fill" style={{ width: percent(time, duration) }} />
        {duration > 0 &&
          starts.map((start, index) => (
            <span
              key={index}
              className="audio-ruler-tick"
              style={{ left: percent(start, duration) }}
            />
          ))}
      </div>
      <input
        type="range"
        className="audio-seek"
        min={0}
        max={Math.max(duration, 0)}
        step={1}
        value={Math.min(time, duration || 0)}
        disabled={!(duration > 0)}
        aria-label={label}
        aria-valuetext={valueText}
        onChange={(event) => onSeek(Number(event.target.value))}
      />
    </div>
  )
}

// Device voice: one segment per paragraph, read ones filled.
export function ParagraphSegments({ index, total, started }) {
  return (
    <div className="audio-segments" aria-hidden="true">
      {Array.from({ length: total }, (_, i) => (
        <span
          key={i}
          data-state={
            !started ? undefined : i < index ? 'done' : i === index ? 'current' : undefined
          }
        />
      ))}
    </div>
  )
}
