import { useEffect } from 'react'
import { JUMP_MAX_AGE_MS, clearJump, readJump, scrollToParagraph } from '../lib/jump.js'

const WAIT_MS = 3_000

// Finishes a citation jump from another chapter: when the "ai:jump" flag is under 15 s old and
// names this chapter, waits up to 3 s for the paragraph, then scrolls to it, flashes it and
// clears the flag. Runs after F4 restored its saved position, so F4 then saves the new place.
export function useJumpOnMount(bookId, chapterNo) {
  useEffect(() => {
    const jump = readJump()
    if (!jump) return
    if (!(Date.now() - jump.at < JUMP_MAX_AGE_MS)) {
      clearJump()
      return
    }
    if (String(jump.bookId) !== String(bookId) || String(jump.chapterNo) !== String(chapterNo))
      return
    const started = performance.now()
    let frame = requestAnimationFrame(function tick() {
      if (scrollToParagraph(jump.p) || performance.now() - started > WAIT_MS) clearJump()
      else frame = requestAnimationFrame(tick)
    })
    return () => cancelAnimationFrame(frame)
  }, [bookId, chapterNo])
}
