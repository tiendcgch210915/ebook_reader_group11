import { useCallback, useEffect, useState, useSyncExternalStore } from 'react'
import { now } from '../lib/prefs.js'

export function useMediaQuery(query) {
  const subscribe = useCallback(
    (onChange) => {
      const list = window.matchMedia(query)
      list.addEventListener('change', onChange)
      return () => list.removeEventListener('change', onChange)
    },
    [query],
  )
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => false,
  )
}

// Current time, refreshed every 30 s, for "5 minutes ago" labels.
export function useNow(intervalMs = 30_000) {
  const [time, setTime] = useState(now)
  useEffect(() => {
    const timer = setInterval(() => setTime(now()), intervalMs)
    return () => clearInterval(timer)
  }, [intervalMs])
  return time
}

const UNITS = [
  ['year', 365 * 24 * 3600],
  ['month', 30 * 24 * 3600],
  ['day', 24 * 3600],
  ['hour', 3600],
  ['minute', 60],
  ['second', 1],
]

export function formatRelative(date, nowMs, language) {
  // A row created after the last clock tick is "now", never "in 10 seconds".
  const seconds = Math.min(0, Math.round((new Date(date).getTime() - nowMs) / 1000))
  const format = new Intl.RelativeTimeFormat(language, { numeric: 'auto' })
  for (const [unit, size] of UNITS)
    if (Math.abs(seconds) >= size || unit === 'second')
      return format.format(Math.round(seconds / size), unit)
}
