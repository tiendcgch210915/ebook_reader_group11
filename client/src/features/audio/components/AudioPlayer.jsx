// Điểm ghép: <AudioPlayer chapterId onEnded />  — Tien viết thật (phát/dừng, tua, tốc độ, loading/lỗi).
// GĐ0: bản giả để Huy đặt vào trang Đọc mà không phải chờ.
export function AudioPlayer({ chapterId }) {
  return (
    <div className="rounded-lg border border-dashed border-slate-300 p-3 text-sm text-slate-500">
      Trình phát audio (Tien) — chương {chapterId}
    </div>
  )
}
