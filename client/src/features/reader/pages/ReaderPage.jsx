import { useParams } from 'react-router'
import { AiPanel } from '../../ai/components/AiPanel.jsx'
import { AudioPlayer } from '../../audio/components/AudioPlayer.jsx'
import { EmptyState } from '../../../shared/ui/index.js'

// Huy: thay nội dung file này. Route đã được khai báo sẵn trong App.jsx.
export function ReaderPage() {
  const { bookId, chapterNo } = useParams()

  return (
    <div className="space-y-4">
      <EmptyState
        title="Trang Đọc"
        description={`Phần của Huy — sách ${bookId}, chương ${chapterNo}.`}
      />
      {/* Điểm ghép do Tien viết — Huy đặt vào trang và truyền chapterId thật:
          <AudioPlayer chapterId onEnded />  — onEnded: chuyển sang chương kế tiếp
          <AiPanel chapterId selectedText /> — selectedText lấy từ window.getSelection() */}
      <AudioPlayer chapterId={0} onEnded={() => {}} />
      <AiPanel chapterId={0} selectedText="" />
    </div>
  )
}
