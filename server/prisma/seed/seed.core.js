import bcrypt from 'bcryptjs'

const ACCOUNTS = [
  { email: 'admin@demo.local', name: 'Admin Demo', role: 'ADMIN' },
  { email: 'user@demo.local', name: 'User Demo', role: 'USER' },
]

// Tien: 2 tài khoản demo (mật khẩu Demo@12345) + 1 sách mẫu 3 chương.
export default async function seedCore(prisma) {
  const passwordHash = await bcrypt.hash('Demo@12345', 10)
  for (const account of ACCOUNTS) {
    await prisma.user.upsert({
      where: { email: account.email },
      update: {},
      create: { ...account, passwordHash },
    })
  }

  const sample = { title: 'Sách mẫu', author: 'Nhóm dự án' }
  if (!(await prisma.book.findFirst({ where: sample }))) {
    const book = await prisma.book.create({
      data: { ...sample, description: 'Cuốn sách mẫu để thử đọc và nghe.' },
    })
    await prisma.chapter.createMany({
      data: [1, 2, 3].map((n) => ({
        bookId: book.id,
        chapterNo: n,
        title: `Chương ${n}`,
        content: `Đoạn một của chương ${n}.\n\nĐoạn hai của chương ${n}.`,
      })),
    })
  }
}
