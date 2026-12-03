import { useQuery } from '@tanstack/react-query'
import { useEffect, useId, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { getErrorMessage } from '../../../../shared/i18n/getErrorMessage.js'
import { Button, ErrorBox, Spinner } from '../../../../shared/ui/index.js'
import { chapterAudioQuery } from '../../api.js'
import { formatPercent } from '../../lib/prefs.js'

const badge = {
  none: 'bg-slate-100 text-slate-700 ring-slate-300',
  pending: 'bg-amber-50 text-amber-800 ring-amber-300',
  ready: 'bg-emerald-50 text-emerald-800 ring-emerald-300',
  failed: 'bg-red-50 text-red-700 ring-red-300',
  outdated: 'bg-orange-50 text-orange-800 ring-orange-300',
}

// "Waiting" behind other jobs (a bulk run queues most chapters), "Generating 45%" while its job
// runs, plain "Generating" when this server has no job for the row.
function pendingLabel(t, { progress, queued }, language) {
  if (queued) return t('admin.status.queued')
  return Number.isFinite(progress)
    ? t('admin.status.pendingProgress', { percent: formatPercent(progress, language) })
    : t('admin.status.pending')
}

export function StatusBadge({ status, errorCode, error, progress, queued }) {
  const { t, i18n } = useTranslation('audio')
  const problem = error ? getErrorMessage(error) : errorCode && t(`errors.${errorCode}`)
  // Admins troubleshoot by code (see docs/F5-audio.md), so show it next to the message.
  const code = error ? error.code : errorCode
  return (
    <div className="space-y-1">
      <span
        className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ring-inset ${badge[status]}`}
      >
        {status === 'pending' && <Spinner size="sm" label={t('admin.status.pending')} />}
        <span className="tabular-nums">
          {status === 'pending'
            ? pendingLabel(t, { progress, queued }, i18n.language)
            : t(`admin.status.${status}`)}
        </span>
      </span>
      {status === 'outdated' && !problem && (
        <p className="max-w-56 text-xs text-slate-600">{t('admin.statusHint.outdated')}</p>
      )}
      {problem && (
        <p className="max-w-64 text-xs text-red-700">
          {problem}
          {code && <span className="block text-[11px] break-all text-red-700/80">{code}</span>}
        </p>
      )}
    </div>
  )
}

// Characters used today, with what the current selection would add on top.
export function UsageMeter({ used, limit, extra = 0, language }) {
  const { t } = useTranslation('audio')
  const number = new Intl.NumberFormat(language)
  const share = (value) => `${Math.min(100, (value / limit) * 100)}%`
  const over = used + extra > limit
  return (
    <div className="min-w-0 space-y-2">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <span className="text-sm font-medium text-slate-700">{t('admin.usage.label')}</span>
        <span className="text-sm tabular-nums text-slate-900">
          {t('admin.usage.value', { used: number.format(used), limit: number.format(limit) })}
        </span>
      </div>
      <div
        role="meter"
        aria-label={t('admin.usage.label')}
        aria-valuemin={0}
        aria-valuemax={limit}
        aria-valuenow={Math.min(used, limit)}
        aria-valuetext={t('admin.usage.value', {
          used: number.format(used),
          limit: number.format(limit),
        })}
        className="relative h-2.5 overflow-hidden rounded-full bg-slate-200"
      >
        <span className="absolute inset-y-0 left-0 bg-indigo-600" style={{ width: share(used) }} />
        {extra > 0 && (
          <span
            className={`absolute inset-y-0 ${over ? 'text-red-500' : 'text-indigo-400'}`}
            style={{
              left: share(used),
              width: share(extra),
              background:
                'repeating-linear-gradient(135deg, currentColor 0 4px, transparent 4px 7px)',
            }}
          />
        )}
      </div>
      <p className={`text-xs ${over ? 'text-red-700' : 'text-slate-600'}`}>
        {extra > 0
          ? t('admin.usage.selection', { chars: number.format(extra) })
          : t('admin.usage.resets')}
      </p>
    </div>
  )
}

// Inline player with the signed URL from GET /chapters/:id/audio.
export function AudioPreview({ chapterId }) {
  const { t, i18n } = useTranslation('audio')
  const audio = useQuery(chapterAudioQuery(chapterId))
  if (audio.isPending) return <Spinner size="sm" />
  if (audio.isError) return <ErrorBox error={audio.error} onRetry={audio.refetch} />
  const { status, reason } = audio.data
  if (status !== 'READY')
    return (
      <p className="text-sm text-slate-600 tabular-nums">
        {status === 'PENDING'
          ? pendingLabel(t, audio.data, i18n.language)
          : ['NOT_CONFIGURED', 'LANGUAGE_UNSUPPORTED'].includes(reason)
            ? t(`fallback.${reason}`)
            : t(`admin.status.${reason.toLowerCase()}`)}
      </p>
    )
  return (
    <audio controls preload="none" src={audio.data.url} className="w-full max-w-xl">
      <track kind="captions" />
    </audio>
  )
}

// Native modal dialog; focus returns to the element that opened it.
export function Dialog({ title, children, actions, onClose }) {
  const ref = useRef(null)
  const titleId = useId()
  useEffect(() => {
    const dialog = ref.current
    const opener = document.activeElement
    dialog.showModal()
    return () => {
      dialog.close()
      if (opener?.isConnected) opener.focus()
    }
  }, [])
  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      className="fixed inset-0 m-auto w-[min(30rem,calc(100%-2rem))] space-y-4 rounded-xl border border-slate-200 bg-white p-6 text-slate-900 shadow-xl backdrop:bg-slate-900/45"
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
    >
      <h2 id={titleId} className="text-xl font-semibold break-words">
        {title}
      </h2>
      {children}
      <div className="flex flex-wrap justify-end gap-2">{actions}</div>
    </dialog>
  )
}

export function DialogButtons({
  cancelLabel,
  confirmLabel,
  onCancel,
  onConfirm,
  busy,
  disabled,
  danger,
}) {
  return (
    <>
      <Button autoFocus variant="secondary" onClick={onCancel} disabled={busy}>
        {cancelLabel}
      </Button>
      <Button
        variant={danger ? 'danger' : 'primary'}
        loading={busy}
        disabled={disabled}
        onClick={onConfirm}
      >
        {confirmLabel}
      </Button>
    </>
  )
}
