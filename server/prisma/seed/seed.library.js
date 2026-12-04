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

  await seedShelfAndNotes(prisma, now)
}

const user01 = 'user01@demo.local'
const user02 = 'user02@demo.local'
const shelf = [
  [user01, 'Cổ Tích Việt Nam Chọn Lọc', 'WANT', 1],
  [user01, 'Mỗi Ngày Tiến Một Bước', 'WANT', 2],
  [user01, 'Bí Ẩn Ở Thư Viện Cũ', 'READING', 5],
  [user01, 'Chuyến Tàu Đêm', 'READING', 8],
  [user01, 'Ngõ Nhỏ Mùa Mưa', 'READING', 12],
  [user01, 'Khu Vườn Của Bé Na', 'DONE', 20],
  [user02, 'Tết Việt: Phong Tục Và Ý Nghĩa', 'WANT', 1],
  [user02, 'Trí Tuệ Nhân Tạo Cho Mọi Người', 'READING', 3],
]
const notes = [
  [user01, 'Ngõ Nhỏ Mùa Mưa', 2, 1, 'Ông lão hiện ra thật có hồn, đúng chất Huế.', 1],
  [user01, 'Chuyến Tàu Đêm', 1, 0, 'Mở đầu rất cuốn, muốn đọc tiếp.', 24],
  [user01, 'Bí Ẩn Ở Thư Viện Cũ', 3, 1, 'Cầu thang này chắc đang giấu điều gì đó.', 72],
  [user02, 'Trí Tuệ Nhân Tạo Cho Mọi Người', 4, 0, 'Giải thích dễ hiểu, nên đọc lại.', 48],
]
const sentences = new Intl.Segmenter('vi', { granularity: 'sentence' })

async function seedShelfAndNotes(prisma, now) {
  const entries = [...shelf, ...notes]
  const users = await prisma.user.findMany({
    where: { email: { in: [...new Set(entries.map(([email]) => email))] } },
    select: { id: true, email: true },
  })
  const books = await prisma.book.findMany({
    where: { title: { in: [...new Set(entries.map(([, title]) => title))] } },
    select: { id: true, title: true },
  })
  function lookup(email, title) {
    const user = users.find((row) => row.email === email)
    const book = books.find((row) => row.title === title)
    if (user && book) return { userId: user.id, bookId: book.id }
    console.warn(`Skipping library entry for ${email}, "${title}": missing user or book.`)
    return null
  }

  for (const [email, title, status, days] of shelf) {
    const key = lookup(email, title)
    if (!key) continue
    const data = { status, addedAt: new Date(now - days * 86_400_000) }
    await prisma.shelfItem.upsert({
      where: { userId_bookId: key },
      create: { ...key, ...data },
      update: data,
    })
  }
  for (const [email, title, chapterNo, index, content, hours] of notes) {
    const key = lookup(email, title)
    if (!key) continue
    const chapter = await prisma.chapter.findUnique({
      where: { bookId_chapterNo: { bookId: key.bookId, chapterNo } },
      select: { id: true, content: true },
    })
    const paragraphs = chapter?.content.trim().split(/\r?\n\s*\n/)
    const paragraph = paragraphs?.[Math.min(index, paragraphs.length - 1)]?.trim()
    if (!paragraph) {
      console.warn(
        `Skipping note for ${email}, "${title}", chapter ${chapterNo}: missing chapter or text.`,
      )
      continue
    }
    const quote = sentences.segment(paragraph).containing(0).segment.slice(0, 160).trimEnd()
    const where = { userId: key.userId, chapterId: chapter.id, quote }
    const timestamp = new Date(now - hours * 3_600_000)
    const data = { content, createdAt: timestamp, updatedAt: timestamp }
    const existing = await prisma.note.findFirst({ where, select: { id: true } })
    if (existing) await prisma.note.update({ where: { id: existing.id }, data })
    else await prisma.note.create({ data: { ...where, ...data } })
  }
}
