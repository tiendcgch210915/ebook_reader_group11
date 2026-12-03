import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { getErrorMessage } from '../../../shared/i18n/getErrorMessage.js'
import { ErrorBox } from '../../../shared/ui/index.js'
import { PENDING_STALL_MS, pendingMovedAt, useChapterAudio, useGenerateAudio } from '../api.js'
import '../audio.css'
import { useDockedBar } from '../hooks/useDockedBar.js'
import {
  clearAutoplay,
  clearParagraph,
  clearPosition,
  markAutoplay,
  now,
  readAutoplay,
} from '../lib/prefs.js'
import { resolveView } from '../lib/view.js'
import { DevicePlayer } from './DevicePlayer.jsx'
import { Mp3Player } from './Mp3Player.jsx'
import { Icon } from './PlayerControls.jsx'
import { PreparingStatus } from './PreparingStatus.jsx'

// True once the preparing progress has not moved for PENDING_STALL_MS (the polling clock records
// each move); the player then reads with the device voice. Checks once a second.
function usePreparingStalled(active, chapterId) {
  const [stalled, setStalled] = useState(false)
  useEffect(() => {
    if (!active) return
    const start = now()
    const timer = setInterval(
      () => setStalled(now() - (pendingMovedAt(chapterId) ?? start) >= PENDING_STALL_MS),
      1000,
    )
    return () => clearInterval(timer)
  }, [active, chapterId])
  return active && stalled
}

// Bottom bar of the reader. <AudioPlayer chapterId onEnded /> — onEnded opens the next chapter.
export function AudioPlayer({ chapterId, onEnded }) {
  return <ChapterAudio key={chapterId} chapterId={chapterId} onEnded={onEnded} />
}

function ChapterAudio({ chapterId, onEnded }) {
  const { t } = useTranslation('audio')
  const barRef = useRef(null)
  const query = useChapterAudio(chapterId)
  const generate = useGenerateAudio()
  // Set when the previous chapter ended less than 15 s ago: keep listening.
  const [autoplay] = useState(readAutoplay)
  // The listener wants sound: play as soon as audio (or a device voice) is ready.
  const [intent, setIntent] = useState(autoplay)
  const [broken, setBroken] = useState(false)
  const requested = useRef(false)

  useDockedBar(barRef)

  useEffect(() => {
    if (autoplay) clearAutoplay()
  }, [autoplay])

  const pending = query.data?.status === 'PENDING' ? query.data : null
  const preparing = generate.isPending || Boolean(pending)
  const stalled = usePreparingStalled(preparing, chapterId)
  const view = resolveView({ query, generate, broken, timedOut: stalled })

  // Autoplay into a chapter without audio: generate it first.
  useEffect(() => {
    if (!intent || view.kind !== 'idle' || requested.current) return
    requested.current = true
    generate.mutate(chapterId)
  }, [intent, view.kind, generate, chapterId])

  function listen() {
    setIntent(true)
    requested.current = true
    generate.mutate(chapterId)
  }

  // End of the chapter (MP3 `ended` or the device voice's last paragraph).
  function finish() {
    clearPosition(chapterId)
    clearParagraph(chapterId)
    markAutoplay()
    onEnded?.()
  }

  let content
  if (view.kind === 'loading') {
    content = (
      <div
        role="status"
        aria-label={t('player.loading')}
        className="flex items-center gap-3 py-1 motion-safe:animate-pulse"
      >
        <span className="audio-skeleton size-10 shrink-0" />
        <span className="audio-skeleton h-1.5 flex-1" />
        <span className="audio-skeleton h-1.5 w-10" />
      </div>
    )
  } else if (view.kind === 'error') {
    content = (
      <ErrorBox
        error={view.error}
        onRetry={() => (view.retry === 'generate' ? generate.mutate(chapterId) : query.refetch())}
      />
    )
  } else if (view.kind === 'idle') {
    content = (
      <div className="flex items-center gap-3 py-0.5">
        <button type="button" className="audio-listen" onClick={listen}>
          <Icon name="play" />
          {t('player.listen')}
        </button>
        <p className="audio-muted text-sm leading-snug">{t('player.listenHint')}</p>
      </div>
    )
  } else if (view.kind === 'preparing') {
    content = <PreparingStatus progress={pending?.progress} queued={pending?.queued === true} />
  } else if (view.kind === 'mp3') {
    content = (
      <Mp3Player
        chapterId={chapterId}
        data={view.data}
        autoStart={intent}
        barRef={barRef}
        refetch={query.refetch}
        onFinish={finish}
        onBroken={() => setBroken(true)}
      />
    )
  } else {
    content = (
      <DevicePlayer
        chapterId={chapterId}
        reason={view.error ? getErrorMessage(view.error) : t(`fallback.${view.reason}`)}
        autoStart={intent}
        barRef={barRef}
        onFinish={finish}
      />
    )
  }

  return (
    <div ref={barRef} className="audio-bar" role="region" aria-label={t('player.label')}>
      {content}
    </div>
  )
}
