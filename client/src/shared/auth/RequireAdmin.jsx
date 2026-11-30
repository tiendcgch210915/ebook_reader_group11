import { Navigate, Outlet, useLocation } from 'react-router'
import { ErrorBox } from '../ui/ErrorBox.jsx'
import { useAuth } from './useAuth.js'

// Chỉ Admin vào được: chưa đăng nhập → /login; đăng nhập nhưng không phải Admin → báo 403.
export function RequireAdmin({ children }) {
  const { user, isAdmin } = useAuth()
  const location = useLocation()
  if (!user) return <Navigate to="/login" state={{ from: location }} replace />
  if (!isAdmin)
    return <ErrorBox error={{ message: 'Bạn không có quyền truy cập trang này (403).' }} />
  return children ?? <Outlet />
}
