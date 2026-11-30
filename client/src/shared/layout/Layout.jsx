import { Link, NavLink, Outlet } from 'react-router'
import { useAuth } from '../auth/useAuth.js'
import { Button } from '../ui/index.js'

const linkClass = ({ isActive }) =>
  `rounded-lg px-3 py-2 text-sm font-medium ${isActive ? 'bg-indigo-50 text-indigo-700' : 'text-slate-600 hover:bg-slate-100'}`

export function Layout() {
  const { user, isAdmin, logout } = useAuth()

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-10 border-b bg-white">
        <nav className="mx-auto flex max-w-6xl flex-wrap items-center gap-1 px-4 py-2">
          <Link to="/" className="mr-4 text-lg font-bold text-indigo-700">
            Ebook AI
          </Link>
          <NavLink to="/" end className={linkClass}>
            Trang chủ
          </NavLink>
          {user && (
            <>
              <NavLink to="/shelf" className={linkClass}>
                Tủ sách
              </NavLink>
              <NavLink to="/notes" className={linkClass}>
                Ghi chú
              </NavLink>
            </>
          )}
          {isAdmin && (
            <>
              <NavLink to="/admin/books" className={linkClass}>
                Quản lý sách
              </NavLink>
              <NavLink to="/admin/genres" className={linkClass}>
                Thể loại
              </NavLink>
              <NavLink to="/admin/audio" className={linkClass}>
                Audio
              </NavLink>
              <NavLink to="/admin/import" className={linkClass}>
                Nhập EPUB
              </NavLink>
            </>
          )}
          <div className="ml-auto flex items-center gap-1">
            {user ? (
              <Button variant="secondary" onClick={logout}>
                Đăng xuất
              </Button>
            ) : (
              <>
                <NavLink to="/login" className={linkClass}>
                  Đăng nhập
                </NavLink>
                <NavLink to="/register" className={linkClass}>
                  Đăng ký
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
