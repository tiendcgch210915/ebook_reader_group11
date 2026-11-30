import { prisma } from '../../src/core/prisma.js'

// Chạy lần lượt theo khóa ngoại: tài khoản → sách/chương → dữ liệu người dùng → audio.
// Mỗi file seed phải chạy lại nhiều lần mà không nhân đôi dữ liệu:
// dùng upsert theo khóa tự nhiên (email, slug, title + chapterNo); KHÔNG gán id thủ công.
const FILES = ['seed.core.js', 'seed.books.js', 'seed.library.js', 'seed.audio.js']

try {
  for (const file of FILES) {
    const { default: run } = await import(`./${file}`)
    console.log(`→ ${file}`)
    await run(prisma)
  }
  console.log('Seed xong.')
} finally {
  await prisma.$disconnect()
}
