import { useCallback, useEffect, useMemo, useState } from 'react'
import { TOKEN_KEY } from '../api/apiFetch.js'
import { AuthContext } from './auth-context.js'

// JWT có payload { id, role, exp } → giải mã ngay ở client,
// nên token thử (npm run token) dán vào localStorage là dùng được liền.
function decode(token) {
  try {
    const base64 = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')
    const payload = JSON.parse(atob(base64))
    return payload.exp * 1000 > Date.now() ? { id: payload.id, role: payload.role } : null
  } catch {
    return null
  }
}

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY))
  const user = useMemo(() => (token ? decode(token) : null), [token])

  const login = useCallback((newToken) => {
    localStorage.setItem(TOKEN_KEY, newToken)
    setToken(newToken)
  }, [])

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY)
    setToken(null)
  }, [])

  // apiFetch báo token hết hạn/sai (401) → đăng xuất
  useEffect(() => {
    window.addEventListener('auth:expired', logout)
    return () => window.removeEventListener('auth:expired', logout)
  }, [logout])

  const value = useMemo(
    () => ({ user, isAdmin: user?.role === 'ADMIN', login, logout }),
    [user, login, logout],
  )

  return <AuthContext value={value}>{children}</AuthContext>
}
