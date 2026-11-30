import { useParams } from 'react-router'
import { EmptyState } from '../../../shared/ui/index.js'
import { ShelfButton } from '../../library/components/ShelfButton.jsx'

// Dung: thay nội dung file này. Route đã được khai báo sẵn trong App.jsx.
export function BookDetailPage() {
  const { id } = useParams()

  return (
    <div className="space-y-4">
      <EmptyState title="Chi tiết sách" description={`Phần của Dung — sách ${id}.`} />
      {/* Điểm ghép do Huy viết — Dung chỉ import và đặt vào trang */}
      <ShelfButton bookId={Number(id)} />
    </div>
  )
}
