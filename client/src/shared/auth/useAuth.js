import { useContext } from 'react'
import { AuthContext } from './auth-context.js'

// const { user, isAdmin, login(token), logout() } = useAuth()   — user = { id, role } hoặc null (Khách)
export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth phải được dùng bên trong <AuthProvider>')
  return ctx
}
