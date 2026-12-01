// Huy: dữ liệu mẫu — vị trí đọc, tủ sách, ghi chú mẫu.
const examples = [
  ['user01@demo.local', 'Ngõ Nhỏ Mùa Mưa', 2, 6.4, 2],
  ['user01@demo.local', 'Chuyến Tàu Đêm', 1, 9.5, 24],
  ['user01@demo.local', 'Bí Ẩn Ở Thư Viện Cũ', 3, 3.2, 96],
  ['user02@demo.local', 'Trí Tuệ Nhân Tạo Cho Mọi Người', 4, 2.5, 72],
]

export default async function seedLibrary(prisma) {
  const now = Date.now()
  for (const [email, title, requestedChapter, requestedPosition, hoursAgo] of examples) {
    const user = await prisma.user.findUnique({ where: { email }, select: { id: true } })
    const book = await prisma.book.findFirst({
      where: { title },
      select: {
        id: true,
        chapters: { orderBy: { chapterNo: 'asc' }, select: { chapterNo: true, content: true } },
      },
    })
    if (!user || !book?.chapters.length) {
      console.warn(
        `Skipping reading progress for ${email}, "${title}": missing user, book or chapters.`,
      )
      continue
    }
    const chapter =
      book.chapters.find((item) => item.chapterNo >= requestedChapter) ?? book.chapters.at(-1)
    const count = chapter.content
      .trim()
      .split(/\r?\n\s*\n/)
      .filter(Boolean).length
    const key = { userId: user.id, bookId: book.id }
    const data = {
      chapterNo: chapter.chapterNo,
      position: Math.max(0, Math.min(requestedPosition, count - 0.001)),
      updatedAt: new Date(now - hoursAgo * 3_600_000),
    }
    await prisma.readingProgress.upsert({
      where: { userId_bookId: key },
      create: { ...key, ...data },
      update: data,
    })
  }
}
