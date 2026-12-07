import { startTransition } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router'
import { RecommendLauncher } from '../../features/ai/recommend/RecommendLauncher.jsx'
import { homePathFor } from '../auth/paths.js'
import { useAuth } from '../auth/useAuth.js'
import { useMe } from '../auth/useMe.js'
import { Button, ErrorBox, Spinner } from '../ui/index.js'

const home = [['/', 'nav.home']]
const readerMenu = [...home, ['/shelf', 'nav.shelf'], ['/notes', 'nav.notes']]
const adminMenu = [
  ['/admin/books', 'nav.books'],
  ['/admin/genres', 'nav.genres'],
  ['/admin/audio', 'nav.audio'],
  ['/admin/import', 'nav.import'],
]
const linkClass = ({ isActive }) =>
  `rounded-lg px-3 py-2 text-sm font-medium ${isActive ? 'bg-indigo-50 text-indigo-700' : 'text-slate-600 hover:bg-slate-100'}`

export function Layout() {
  const { t } = useTranslation()
  const { user, isAdmin, logout } = useAuth()
  const me = useMe()
  const location = useLocation()
  const navigate = useNavigate()
  const menu = isAdmin ? adminMenu : user ? readerMenu : home
  const role = me.data?.role ?? user?.role

  function handleLogout() {
    startTransition(() => {
      navigate('/', { replace: true })
      logout()
    })
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-10 border-b bg-white">
        <nav
          aria-label={t('nav.label')}
          className="mx-auto flex max-w-6xl flex-wrap items-center gap-1 px-4 py-2"
        >
          <Link to={homePathFor(user?.role)} className="mr-4 text-lg font-bold text-indigo-700">
            {t('brand')}
          </Link>
          {menu.map(([path, key]) => (
            <NavLink key={path} to={path} end={path === '/'} className={linkClass}>
              {t(key)}
            </NavLink>
          ))}
          <NavLink to="/settings" className={linkClass}>
            {t('nav.settings')}
          </NavLink>
          <div className="ml-auto flex min-w-0 max-w-full flex-wrap items-center gap-2">
            <RecommendLauncher />
            {user ? (
              <>
                {me.isPending && <Spinner size="sm" />}
                {me.isError && <ErrorBox error={me.error} onRetry={() => me.refetch()} />}
                {me.data && (
                  <span
                    title={me.data.name}
                    className="min-w-0 max-w-28 truncate text-sm font-medium sm:max-w-48"
                  >
                    {me.data.name}
                  </span>
                )}
                <span className="rounded-full bg-indigo-50 px-2 py-1 text-xs font-medium text-indigo-700">
                  {t(`roles.${role}`)}
                </span>
                <Button variant="secondary" onClick={handleLogout}>
                  {t('nav.logout')}
                </Button>
              </>
            ) : (
              <>
                <NavLink to="/login" state={location.state} className={linkClass}>
                  {t('nav.login')}
                </NavLink>
                <NavLink to="/register" state={location.state} className={linkClass}>
                  {t('nav.register')}
                </NavLink>
              </>
            )}
          </div>
        </nav>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6">
        <Outlet />
      </main>
    </div>
  )
}
