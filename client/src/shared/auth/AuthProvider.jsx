import { useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { TOKEN_KEY } from '../api/apiFetch.js'
import { AuthContext } from './auth-context.js'
import { meQueryKey } from './useMe.js'

function decode(token) {
  if (!token) return null
  try {
    const parts = token.split('.')
    if (parts.length !== 3) return null
    const encoded = parts[1].replace(/-/g, '+').replace(/_/g, '/')
    const { id, role, exp } = JSON.parse(atob(encoded))
    if (!Number.isSafeInteger(id) || id < 1 || !['USER', 'ADMIN'].includes(role)) return null
    if (!Number.isFinite(exp) || exp * 1000 <= Date.now()) return null
    return { user: { id, role }, expiresAt: exp * 1000 }
  } catch {
    return null
  }
}

export function AuthProvider({ children }) {
  const queryClient = useQueryClient()
  const [session, setSession] = useState(() => decode(localStorage.getItem(TOKEN_KEY)))
  const user = session?.user ?? null

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY)
    queryClient.removeQueries({ queryKey: meQueryKey, exact: true })
    setSession(null)
  }, [queryClient])

  const login = useCallback(
    (token) => {
      const next = decode(token)
      if (!next) return logout()
      queryClient.removeQueries({ queryKey: meQueryKey, exact: true })
      localStorage.setItem(TOKEN_KEY, token)
      setSession(next)
    },
    [queryClient, logout],
  )

  useEffect(() => {
    window.addEventListener('auth:expired', logout)
    return () => window.removeEventListener('auth:expired', logout)
  }, [logout])

  useEffect(() => {
    if (!session) {
      const stored = localStorage.getItem(TOKEN_KEY)
      if (stored && !decode(stored)) localStorage.removeItem(TOKEN_KEY)
      return
    }
    let timer
    function scheduleExpiry() {
      const delay = Math.min(session.expiresAt - Date.now(), 2_147_483_647)
      timer = window.setTimeout(() => {
        if (Date.now() >= session.expiresAt) logout()
        else scheduleExpiry()
      }, delay)
    }
    scheduleExpiry()
    return () => window.clearTimeout(timer)
  }, [session, logout])

  const value = useMemo(
    () => ({ user, isAdmin: user?.role === 'ADMIN', login, logout }),
    [user, login, logout],
  )
  return <AuthContext value={value}>{children}</AuthContext>
}
