import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { setMediaPlaybackState, useMediaSession } from '../hooks/useMediaSession.js'
import { useParagraphHighlight } from '../hooks/useParagraphHighlight.js'
import {
  clearPosition,
  formatTime,
  now,
  paragraphAt,
  readFollow,
  readPosition,
  readRate,
  saveFollow,
  savePosition,
  saveRate,
} from '../lib/prefs.js'
import {
  FollowToggle,
  IconButton,
  ParagraphRuler,
  SkipButton,
  SpeedSelect,
} from './PlayerControls.jsx'

const SAVE_EVERY_MS = 5000
const SKIP_SECONDS = 15
const END_MARGIN_SECONDS = 5

export function Mp3Player({ chapterId, data, autoStart, barRef, refetch, onFinish, onBroken }) {
  const { t, i18n } = useTranslation('audio')
  const audioRef = useRef(null)
  const savedAt = useRef(0)
  const autoStarted = useRef(false)
  // After an <audio> error: refetch once (new signed URL) and continue at the same second.
  const recovery = useRef({ used: false, at: null, play: false })
  const [playing, setPlaying] = useState(false)
  const [time, setTime] = useState(0)
  const [duration, setDuration] = useState(data.durationSec ?? 0)
  const [rate, setRate] = useState(readRate)
  const [follow, setFollow] = useState(readFollow)
  const [reloads, setReloads] = useState(0)

  const active = playing || time > 0 ? paragraphAt(data.paragraphStarts, time) : -1
  useParagraphHighlight({ active, follow, playing, barRef })

  function skip(seconds) {
    const audio = audioRef.current
    const end = Number.isFinite(audio.duration) ? audio.duration : duration
    audio.currentTime = Math.min(Math.max(audio.currentTime + seconds, 0), end)
  }

  function toggle() {
    const audio = audioRef.current
    // A play() refused by the autoplay policy just leaves the Play button showing.
    if (audio.paused) audio.play().catch(() => {})
    else audio.pause()
  }

  const actions = useRef(null)
  useEffect(() => {
    actions.current = {
      play: () => audioRef.current?.play().catch(() => {}),
      pause: () => audioRef.current?.pause(),
      seekbackward: (details) => skip(-(details?.seekOffset ?? SKIP_SECONDS)),
      seekforward: (details) => skip(details?.seekOffset ?? SKIP_SECONDS),
    }
  })
  useMediaSession({
    title: t('chapterLabel', {
      n: new Intl.NumberFormat(i18n.language).format(data.chapter.chapterNo),
      title: data.chapter.title,
    }),
    album: data.book.title,
    artist: data.book.author,
    cover: data.book.coverUrl,
    actions,
  })

  // Leaving the chapter (or the page): remember the position and stop.
  useEffect(() => {
    const audio = audioRef.current
    const remember = () => {
      if (audio.readyState > 0 && !audio.ended) savePosition(chapterId, audio.currentTime)
    }
    window.addEventListener('pagehide', remember)
    return () => {
      window.removeEventListener('pagehide', remember)
      remember()
      audio.pause()
    }
  }, [chapterId])

  // The refetched URL can be the same string; then reload the element explicitly.
  useEffect(() => {
    if (reloads) audioRef.current?.load()
  }, [reloads])

  function changeRate(value) {
    const audio = audioRef.current
    audio.defaultPlaybackRate = value
    audio.playbackRate = value
    setRate(value)
    saveRate(value)
  }

  function changeFollow(on) {
    setFollow(on)
    saveFollow(on)
  }

  const events = {
    onLoadedMetadata: (event) => {
      const audio = event.currentTarget
      audio.defaultPlaybackRate = rate
      audio.playbackRate = rate
      if (Number.isFinite(audio.duration)) setDuration(audio.duration)
      const resumeAt = recovery.current.at ?? readPosition(chapterId)
      if (resumeAt > 0 && resumeAt < audio.duration - END_MARGIN_SECONDS)
        audio.currentTime = resumeAt
      setTime(audio.currentTime)
      const play = recovery.current.play || (autoStart && !autoStarted.current)
      autoStarted.current = true
      recovery.current = { ...recovery.current, at: null, play: false }
      if (play) audio.play().catch(() => {})
    },
    onDurationChange: (event) => {
      if (Number.isFinite(event.currentTarget.duration)) setDuration(event.currentTarget.duration)
    },
    onSeeked: (event) => savePosition(chapterId, event.currentTarget.currentTime),
    onTimeUpdate: (event) => {
      const audio = event.currentTarget
      setTime(audio.currentTime)
      if (!audio.paused && now() - savedAt.current >= SAVE_EVERY_MS) {
        savedAt.current = now()
        savePosition(chapterId, audio.currentTime)
      }
    },
    onPlay: () => {
      savedAt.current = now()
      setPlaying(true)
      setMediaPlaybackState('playing')
    },
    onPlaying: () => {
      recovery.current.used = false
    },
    onPause: (event) => {
      const audio = event.currentTarget
      setPlaying(false)
      setMediaPlaybackState('paused')
      if (audio.ended) return
      if (audio.currentTime < 1) clearPosition(chapterId)
      else savePosition(chapterId, audio.currentTime)
    },
    onEnded: () => {
      setPlaying(false)
      clearPosition(chapterId)
      onFinish()
    },
    onError: (event) => {
      const audio = event.currentTarget
      if (recovery.current.used) return onBroken()
      recovery.current = {
        used: true,
        at: audio.currentTime || time,
        play: playing || (autoStart && !autoStarted.current),
      }
      refetch().then(({ data: next }) => {
        if (next?.url === data.url) setReloads((count) => count + 1)
      })
    },
  }

  return (
    <>
      <audio ref={audioRef} src={data.url} preload="metadata" {...events} />
      <div className="flex items-center gap-2 text-xs tabular-nums">
        <span className="w-10 shrink-0">{formatTime(time)}</span>
        <div className="min-w-0 flex-1">
          <ParagraphRuler
            duration={duration}
            time={time}
            starts={data.paragraphStarts}
            active={active}
            label={t('player.seek')}
            valueText={formatTime(time)}
            onSeek={(value) => {
              audioRef.current.currentTime = value
              setTime(value)
            }}
          />
        </div>
        <span className="audio-muted w-10 shrink-0 text-right">{formatTime(duration)}</span>
      </div>
      <div className="mt-1 flex items-center gap-1">
        <SkipButton
          direction="back"
          label={t('player.back15')}
          onClick={() => skip(-SKIP_SECONDS)}
        />
        <IconButton
          primary
          icon={playing ? 'pause' : 'play'}
          label={t(playing ? 'player.pause' : 'player.play')}
          onClick={toggle}
        />
        <SkipButton
          direction="forward"
          label={t('player.forward15')}
          onClick={() => skip(SKIP_SECONDS)}
        />
        <div className="ml-auto flex items-center gap-1">
          <SpeedSelect rate={rate} onChange={changeRate} />
          <FollowToggle on={follow} onChange={changeFollow} />
        </div>
      </div>
    </>
  )
}
