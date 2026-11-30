import { useTranslation } from 'react-i18next'
import { Link, Navigate, Outlet, useLocation } from 'react-router'
import { EmptyState } from '../ui/EmptyState.jsx'
import { homePathFor } from './paths.js'
import { useAuth } from './useAuth.js'

// Chỉ Admin vào được: chưa đăng nhập → /login; đăng nhập nhưng không phải Admin → báo 403.
export function RequireAdmin({ children }) {
  const { t } = useTranslation()
  const { user, isAdmin } = useAuth()
  const location = useLocation()
  if (!user) return <Navigate to="/login" state={{ from: location }} replace />
  if (!isAdmin)
    return (
      <EmptyState
        title={t('pages.forbidden')}
        description={t('pages.forbiddenDescription')}
        action={
          <Link
            to={homePathFor(user.role)}
            className="text-sm font-medium text-indigo-600 hover:underline"
          >
            {t('ui.home')}
          </Link>
        }
      />
    )
  return children ?? <Outlet />
}
