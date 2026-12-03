// Player settings and positions kept in the browser.
//   audio:rate          playback speed, shared by the MP3 player and the device voice
//   audio:follow        "Follow text" (on unless set to "false")
//   audio:pos:{id}      MP3 position of a chapter, in seconds
//   audio:tts:{id}      device-voice paragraph of a chapter
//   audio:autoplay      sessionStorage: time a chapter ended, so the next one starts by itself

export const RATES = [0.75, 1, 1.25, 1.5, 1.75, 2]
const AUTOPLAY_WINDOW_MS = 15_000

function read(storage, key) {
  try {
    return storage.getItem(key)
  } catch {
    return null
  }
}

function write(storage, key, value) {
  try {
    if (value === null) storage.removeItem(key)
    else storage.setItem(key, value)
  } catch {
    // Private mode or a full quota: the setting just isn't remembered.
  }
}

export function readRate() {
  const rate = Number(read(localStorage, 'audio:rate'))
  return RATES.includes(rate) ? rate : 1
}
export const saveRate = (rate) => write(localStorage, 'audio:rate', String(rate))

export const readFollow = () => read(localStorage, 'audio:follow') !== 'false'
export const saveFollow = (on) => write(localStorage, 'audio:follow', String(on))

export function readPosition(chapterId) {
  const seconds = Number(read(localStorage, `audio:pos:${chapterId}`))
  return Number.isFinite(seconds) && seconds > 0 ? seconds : 0
}
// Only positive positions are written, so a player torn down before it loaded keeps the old one.
export function savePosition(chapterId, seconds) {
  if (seconds > 0) write(localStorage, `audio:pos:${chapterId}`, seconds.toFixed(1))
}
export const clearPosition = (chapterId) => write(localStorage, `audio:pos:${chapterId}`, null)

export function readParagraph(chapterId) {
  const index = Number(read(localStorage, `audio:tts:${chapterId}`))
  return Number.isInteger(index) && index > 0 ? index : 0
}
export const saveParagraph = (chapterId, index) =>
  write(localStorage, `audio:tts:${chapterId}`, String(index))
export const clearParagraph = (chapterId) => write(localStorage, `audio:tts:${chapterId}`, null)

export function readAutoplay() {
  const at = Number(read(sessionStorage, 'audio:autoplay'))
  return at > 0 && Date.now() - at < AUTOPLAY_WINDOW_MS
}
export const markAutoplay = () => write(sessionStorage, 'audio:autoplay', String(Date.now()))
export const clearAutoplay = () => write(sessionStorage, 'audio:autoplay', null)

// 83 → "1:23", 3725 → "1:02:05"
export function formatTime(value) {
  const total = Math.max(0, Math.floor(Number.isFinite(value) ? value : 0))
  const hours = Math.floor(total / 3600)
  const minutes = Math.floor((total % 3600) / 60)
  const seconds = String(total % 60).padStart(2, '0')
  return hours ? `${hours}:${String(minutes).padStart(2, '0')}:${seconds}` : `${minutes}:${seconds}`
}

// 62 → "62%", written the way the interface language writes it.
export const formatPercent = (value, language) =>
  new Intl.NumberFormat(language, { style: 'percent' }).format(value / 100)

// Last paragraph whose estimated start is at or before the current second (-1 = the heading).
export function paragraphAt(starts, seconds) {
  let index = -1
  for (let i = 0; i < starts.length && starts[i] <= seconds; i++) index = i
  return index
}

export const now = () => Date.now()
