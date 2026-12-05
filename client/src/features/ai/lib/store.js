import { useSyncExternalStore } from 'react'

// Module state that outlives the reader's per-chapter remount: the last Ask answers of each book
// (in memory only) and the drawer to reopen after a citation jump to another chapter.
const MAX_ANSWERS = 10
const REOPEN_MS = 15_000
const EMPTY = Object.freeze([])
const answers = new Map() // bookId → entries, newest first
const listeners = new Set()
let reopen = null
let nextId = 1

const subscribe = (listener) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export const getAnswers = (bookId) => answers.get(String(bookId)) ?? EMPTY

export function addAnswer(bookId, entry) {
  const key = String(bookId)
  answers.set(key, [{ id: nextId++, ...entry }, ...getAnswers(key)].slice(0, MAX_ANSWERS))
  for (const listener of listeners) listener()
}

export function useAskHistory(bookId) {
  return useSyncExternalStore(subscribe, () => getAnswers(bookId))
}

// { bookId, chapterNo, tab } to reopen once that chapter mounts (desktop jumps only).
export function setReopen(target) {
  reopen = { ...target, bookId: String(target.bookId), chapterNo: String(target.chapterNo), at: Date.now() }
}

export function peekReopen(bookId, chapterNo) {
  const fresh = reopen && Date.now() - reopen.at < REOPEN_MS
  return fresh && reopen.bookId === String(bookId) && reopen.chapterNo === String(chapterNo)
    ? reopen
    : null
}

export function clearReopen() {
  reopen = null
}
