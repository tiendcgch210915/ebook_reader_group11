import { useSyncExternalStore } from 'react'

// Below 768 px the drawer is a bottom sheet instead of a side sheet.
const QUERY = '(max-width: 767.98px)'

const subscribe = (onChange) => {
  const list = window.matchMedia(QUERY)
  list.addEventListener('change', onChange)
  return () => list.removeEventListener('change', onChange)
}

export const isNarrow = () => window.matchMedia(QUERY).matches

export function useNarrow() {
  return useSyncExternalStore(subscribe, isNarrow)
}
