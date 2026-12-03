import { useEffect, useState } from 'react'

// Whole seconds since startedAt (ms epoch), ticking once a second; 0 without startedAt.
export function useElapsed(startedAt) {
  const [now, setNow] = useState(startedAt ?? 0)
  useEffect(() => {
    if (!startedAt) return
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [startedAt])
  return startedAt ? Math.max(0, Math.floor((now - startedAt) / 1000)) : 0
}
