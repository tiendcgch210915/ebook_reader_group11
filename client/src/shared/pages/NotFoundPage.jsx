import { Link } from 'react-router'
import { EmptyState } from '../ui/index.js'

export function NotFoundPage() {
  return (
    <EmptyState
      title="404 — Không tìm thấy trang"
      description="Đường dẫn không tồn tại."
      action={
        <Link to="/" className="text-sm font-medium text-indigo-600 hover:underline">
          Về trang chủ
        </Link>
      }
    />
  )
}
