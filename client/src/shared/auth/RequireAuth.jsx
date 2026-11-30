import { Navigate, Outlet, useLocation } from 'react-router'
import { useAuth } from './useAuth.js'

// Bọc trang cần đăng nhập: <RequireAuth><Trang /></RequireAuth> hoặc làm route cha có <Outlet />.
export function RequireAuth({ children }) {
  const { user } = useAuth()
  const location = useLocation()
  if (!user) return <Navigate to="/login" state={{ from: location }} replace />
  return children ?? <Outlet />
}
