import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useDeviceVoice } from '../hooks/useDeviceVoice.js'
import { useParagraphHighlight } from '../hooks/useParagraphHighlight.js'
import { readFollow, readRate, saveFollow, saveRate } from '../lib/prefs.js'
import { FollowToggle, IconButton, ParagraphSegments, SpeedSelect } from './PlayerControls.jsx'

// Reads the chapter with the device's own voice when generated audio is not available.
export function DevicePlayer({ chapterId, reason, autoStart, barRef, onFinish }) {
  const { t, i18n } = useTranslation('audio')
  const [rate, setRate] = useState(readRate)
  const [follow, setFollow] = useState(readFollow)
  const voice = useDeviceVoice({ chapterId, rate, onFinish })
  const autoStarted = useRef(false)
  const number = new Intl.NumberFormat(i18n.language)

  useParagraphHighlight({
    active: voice.started ? voice.index : -1,
    follow,
    playing: voice.speaking,
    barRef,
  })

  // Listen was pressed (or the previous chapter just ended): start as soon as a voice is ready.
  useEffect(() => {
    if (!autoStart || autoStarted.current || voice.status !== 'ready' || !voice.total) return
    autoStarted.current = true
    voice.play()
  }, [autoStart, voice])

  const notice = (
    <p className="text-xs leading-snug">
      <span className="font-semibold">{t('player.deviceVoice')}</span>{' '}
      <span className="audio-muted">{reason}</span>
    </p>
  )

  if (voice.status === 'loading')
    return (
      <div role="status" aria-label={t('player.loadingVoices')}>
        {notice}
        <div className="audio-segments motion-safe:animate-pulse" aria-hidden="true">
          <span />
        </div>
      </div>
    )

  const problem =
    voice.status === 'unsupported'
      ? 'player.noSpeech'
      : voice.status === 'missing'
        ? 'player.noDeviceVoice'
        : !voice.total && 'player.nothingToRead'
  if (problem)
    return (
      <div className="py-1">
        {notice}
        <p className="mt-1 text-sm font-medium" role="status">
          {t(problem)}
        </p>
      </div>
    )

  return (
    <>
      {notice}
      <ParagraphSegments index={voice.index} total={voice.total} started={voice.started} />
      <div className="flex items-center gap-1">
        <IconButton
          icon="previous"
          label={t('player.previousParagraph')}
          disabled={voice.index === 0}
          onClick={voice.previous}
        />
        <IconButton
          primary
          icon={voice.speaking ? 'pause' : 'play'}
          label={t(voice.speaking ? 'player.pause' : 'player.play')}
          onClick={voice.speaking ? voice.pause : voice.play}
        />
        <IconButton
          icon="next"
          label={t('player.nextParagraph')}
          disabled={voice.index >= voice.total - 1}
          onClick={voice.next}
        />
        <p className="ml-1 text-xs whitespace-nowrap tabular-nums" aria-live="polite">
          {t('player.paragraphOf', {
            n: number.format(voice.index + 1),
            total: number.format(voice.total),
          })}
        </p>
        <div className="ml-auto flex items-center gap-1">
          <SpeedSelect
            rate={rate}
            onChange={(value) => {
              setRate(value)
              saveRate(value)
              voice.changeRate(value)
            }}
          />
          <FollowToggle
            on={follow}
            onChange={(on) => {
              setFollow(on)
              saveFollow(on)
            }}
          />
        </div>
      </div>
    </>
  )
}
