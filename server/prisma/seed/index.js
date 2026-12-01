import { prisma } from '../../src/core/prisma.js'

// Chạy lần lượt theo khóa ngoại: tài khoản → sách/chương → dữ liệu người dùng → audio.
// Mỗi file seed phải chạy lại nhiều lần mà không nhân đôi dữ liệu:
// dùng upsert theo khóa tự nhiên (email, slug, title + chapterNo); KHÔNG gán id thủ công.
const FILES = ['seed.core.js', 'seed.books.js', 'seed.library.js', 'seed.audio.js']

try {
  await prisma.$transaction(
    async (tx) => {
      // Các khóa ngoại ON DELETE CASCADE dọn toàn bộ bản ghi phụ thuộc.
      await tx.user.deleteMany()
      await tx.book.deleteMany()
      await tx.genre.deleteMany()

      for (const file of FILES) {
        const { default: run } = await import(`./${file}`)
        console.log(`→ ${file}`)
        await run(tx)
      }
    },
    { isolationLevel: 'Serializable', timeout: 120_000 },
  )
  console.log('Seed xong.')
} finally {
  await prisma.$disconnect()
}
