import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import {
  articleLanguage,
  articleParagraphCount,
  articleParagraphs,
  subscribeNothing,
} from '../lib/article.js'
import { clearParagraph, readParagraph, saveParagraph } from '../lib/prefs.js'

const synth = typeof window === 'undefined' ? undefined : window.speechSynthesis
const NO_VOICES = []
let voicesKey = ''
let voicesSnapshot = NO_VOICES

// Browsers may load voices after the page (Chrome fires `voiceschanged`); keep one stable array.
function getVoices() {
  const list = synth?.getVoices() ?? NO_VOICES
  const key = list.map((voice) => `${voice.voiceURI}|${voice.lang}`).join(',')
  if (key !== voicesKey) {
    voicesKey = key
    voicesSnapshot = list.length ? list : NO_VOICES
  }
  return voicesSnapshot
}

function subscribeVoices(onChange) {
  synth?.addEventListener?.('voiceschanged', onChange)
  return () => synth?.removeEventListener?.('voiceschanged', onChange)
}

const matchesLanguage = (voice, language) =>
  voice.lang.replace('_', '-').toLowerCase().startsWith(language.toLowerCase())

// Web Speech API reader: one utterance per `article [data-p]` paragraph, in order.
// status: loading | ready | missing (no voice for the book language) | unsupported
export function useDeviceVoice({ chapterId, rate, onFinish }) {
  const voices = useSyncExternalStore(subscribeVoices, getVoices, () => NO_VOICES)
  const language = useSyncExternalStore(subscribeNothing, articleLanguage, () => '')
  const total = useSyncExternalStore(subscribeNothing, articleParagraphCount, () => 0)
  const [waited, setWaited] = useState(false)
  const [index, setIndex] = useState(() => readParagraph(chapterId))
  const [speaking, setSpeaking] = useState(false)
  const [started, setStarted] = useState(false)
  const engine = useRef(null)
  const latest = useRef(null)

  const voice = language ? (voices.find((item) => matchesLanguage(item, language)) ?? null) : null
  const status = !synth
    ? 'unsupported'
    : voice
      ? 'ready'
      : voices.length || waited
        ? 'missing'
        : 'loading'

  useEffect(() => {
    latest.current = { voice, rate, onFinish }
  })

  // Chrome lists voices only after `voiceschanged`; if nothing arrives, there are none.
  useEffect(() => {
    const timer = setTimeout(() => setWaited(true), 3000)
    return () => clearTimeout(timer)
  }, [])

  useEffect(() => {
    let token = 0
    function stop() {
      token++ // callbacks of the cancelled utterance see a stale token and do nothing
      if (synth?.speaking || synth?.pending) synth.cancel()
    }
    function speak(from, rateOverride) {
      stop()
      const current = token
      const { voice, rate, onFinish } = latest.current
      const paragraphs = articleParagraphs()
      if (!voice) return
      if (from >= paragraphs.length) {
        clearParagraph(chapterId)
        setSpeaking(false)
        setStarted(false)
        setIndex(0)
        onFinish?.()
        return
      }
      const utterance = new SpeechSynthesisUtterance(paragraphs[from].textContent)
      utterance.voice = voice
      utterance.lang = voice.lang
      utterance.rate = rateOverride ?? rate
      utterance.onend = () => {
        if (current === token) speak(from + 1)
      }
      utterance.onerror = (event) => {
        if (current !== token || event.error === 'interrupted' || event.error === 'canceled') return
        setSpeaking(false)
      }
      setIndex(from)
      setSpeaking(true)
      setStarted(true)
      saveParagraph(chapterId, from)
      synth.speak(utterance)
    }
    engine.current = { speak, stop }
    return () => {
      stop()
      engine.current = null
    }
  }, [chapterId])

  const clamp = (value) => Math.min(Math.max(value, 0), Math.max(total - 1, 0))

  function move(delta) {
    const target = clamp(index + delta)
    if (speaking) return engine.current?.speak(target)
    setIndex(target)
    setStarted(true)
    saveParagraph(chapterId, target)
  }

  return {
    status,
    voiceName: voice?.name ?? null,
    index: clamp(index),
    total,
    speaking,
    started,
    play: () => engine.current?.speak(clamp(index)),
    // Pausing cancels the utterance; playing again restarts that paragraph.
    pause: () => {
      engine.current?.stop()
      setSpeaking(false)
    },
    previous: () => move(-1),
    next: () => move(1),
    // A new speed applies to the next utterance; restart the current one to hear it now.
    changeRate: (nextRate) => {
      if (speaking) engine.current?.speak(clamp(index), nextRate)
    },
  }
}
