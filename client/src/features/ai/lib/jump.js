import { scrollToReadingArea } from '../../reader/lib/layout.js'
import { findParagraph } from './reader.js'

// Citation jumps. Same chapter: scroll the paragraph to the middle and flash it for 2 s.
// Another chapter: remember { bookId, chapterNo, p, at } in sessionStorage "ai:jump", navigate,
// and let the next chapter's panel finish the jump (useJumpOnMount).
export const JUMP_KEY = 'ai:jump'
export const JUMP_MAX_AGE_MS = 15_000
const FLASH_MS = 2_000
const flashes = new WeakMap()

export function flash(element) {
  clearTimeout(flashes.get(element))
  element.removeAttribute('data-ai-target')
  void element.offsetWidth // restart the animation when the same paragraph is hit again
  element.setAttribute('data-ai-target', 'true')
  flashes.set(
    element,
    setTimeout(() => element.removeAttribute('data-ai-target'), FLASH_MS),
  )
}

// true when the paragraph exists (then it is scrolled to and flashed).
export function scrollToParagraph(paragraph) {
  const element = findParagraph(paragraph)
  if (!element) return false
  scrollToReadingArea(element.getBoundingClientRect().top)
  flash(element)
  return true
}

export function saveJump({ bookId, chapterNo, paragraph }) {
  sessionStorage.setItem(
    JUMP_KEY,
    JSON.stringify({
      bookId: String(bookId),
      chapterNo: Number(chapterNo),
      p: paragraph,
      at: Date.now(),
    }),
  )
}

export function readJump() {
  try {
    return JSON.parse(sessionStorage.getItem(JUMP_KEY))
  } catch {
    return null
  }
}

export const clearJump = () => sessionStorage.removeItem(JUMP_KEY)
