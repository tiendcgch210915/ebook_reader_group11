import { lazy, Suspense } from 'react'
import { Route, Routes } from 'react-router'
import { AdminBookFormPage } from './features/admin-books/pages/AdminBookFormPage.jsx'
import { AdminBooksPage } from './features/admin-books/pages/AdminBooksPage.jsx'
import { AdminGenresPage } from './features/admin-books/pages/AdminGenresPage.jsx'
import { AdminImportPage } from './features/admin-tools/pages/AdminImportPage.jsx'
import { AdminAudioPage } from './features/audio/pages/AdminAudioPage.jsx'
import { LoginPage } from './features/auth/pages/LoginPage.jsx'
import { RegisterPage } from './features/auth/pages/RegisterPage.jsx'
import { VerifyEmailPage } from './features/auth/pages/VerifyEmailPage.jsx'
import { BookDetailPage } from './features/catalog/pages/BookDetailPage.jsx'
import { HomePage } from './features/catalog/pages/HomePage.jsx'
import { NotesPage } from './features/library/pages/NotesPage.jsx'
import { ShelfPage } from './features/library/pages/ShelfPage.jsx'
import { ReaderSkeleton } from './features/reader/components/ReaderSkeleton.jsx'
import { ReaderPage } from './features/reader/pages/ReaderPage.jsx'
import { SettingsPage } from './features/settings/pages/SettingsPage.jsx'
import { RequireAdmin } from './shared/auth/RequireAdmin.jsx'
import { RequireAuth } from './shared/auth/RequireAuth.jsx'
import { RoleHome } from './shared/auth/RoleHome.jsx'
import { Layout } from './shared/layout/Layout.jsx'
import { NotFoundPage } from './shared/pages/NotFoundPage.jsx'

const ReadEntryPage = lazy(() => import('./features/reader/pages/ReadEntryPage.jsx'))

// FILE CỦA TIEN — mọi route đã khai báo sẵn; Huy/Dung chỉ sửa nội dung trang trong thư mục features/ của mình.
export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        {/* Công khai */}
        <Route
          index
          element={
            <RoleHome>
              <HomePage />
            </RoleHome>
          }
        />{' '}
        {/* Dung */}
        <Route path="books/:id" element={<BookDetailPage />} /> {/* Dung */}
        <Route path="settings" element={<SettingsPage />} />
        <Route path="login" element={<LoginPage />} /> {/* Huy */}
        <Route path="register" element={<RegisterPage />} /> {/* Huy */}
        <Route path="verify-email" element={<VerifyEmailPage />} /> {/* Huy */}
        {/* Cần đăng nhập */}
        <Route element={<RequireAuth />}>
          <Route
            path="read/:bookId"
            element={
              <Suspense fallback={<ReaderSkeleton />}>
                <ReadEntryPage />
              </Suspense>
            }
          />
          <Route path="read/:bookId/:chapterNo" element={<ReaderPage />} /> {/* Huy */}
          <Route path="shelf" element={<ShelfPage />} /> {/* Huy */}
          <Route path="notes" element={<NotesPage />} /> {/* Huy */}
        </Route>
        {/* Chỉ Admin */}
        <Route element={<RequireAdmin />}>
          <Route path="admin/books" element={<AdminBooksPage />} /> {/* Dung */}
          <Route path="admin/books/:id" element={<AdminBookFormPage />} /> {/* Dung */}
          <Route path="admin/genres" element={<AdminGenresPage />} /> {/* Dung */}
          <Route path="admin/audio" element={<AdminAudioPage />} /> {/* Tien */}
          <Route path="admin/import" element={<AdminImportPage />} /> {/* Tien */}
        </Route>
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  )
}
