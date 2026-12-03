import { useTranslation } from 'react-i18next'
import { formatPercent } from '../lib/prefs.js'

const ALMOST_READY = 90

// The bar while a chapter's audio is being made. `progress` (0–99) is the server's estimate of
// the work done (audio.progress.js); it fills the same rule the seek bar uses once the audio is
// ready. Without it (the request is still on its way, or the server lost track of the job) the
// rule shows a moving segment instead.
export function PreparingStatus({ progress, queued }) {
  const { t, i18n } = useTranslation('audio')
  const known = Number.isFinite(progress)
  let label = t('player.preparing')
  if (queued) label = t('player.queued')
  else if (known && progress >= ALMOST_READY) label = t('player.almostReady')

  return (
    <div>
      {known ? (
        <div
          className="audio-progress"
          role="progressbar"
          aria-label={t('player.preparing')}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={progress}
        >
          <span style={{ '--audio-progress': `${progress}%` }} />
        </div>
      ) : (
        <div className="audio-working" aria-hidden="true" />
      )}
      <p className="flex items-baseline justify-between gap-3 text-sm">
        <span role="status" className="font-medium">
          {label}
        </span>
        {known && (
          <span className="audio-percent" aria-hidden="true">
            {formatPercent(progress, i18n.language)}
          </span>
        )}
      </p>
    </div>
  )
}
