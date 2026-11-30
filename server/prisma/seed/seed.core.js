import { readFileSync } from 'node:fs'
import bcrypt from 'bcryptjs'

// Tài khoản demo lấy từ data/accounts.json: 3 ADMIN + 10 USER, dùng chung một mật khẩu.
// Mật khẩu được băm bằng bcryptjs (cost 10) — cùng thư viện và cost với /api/auth,
// nên đăng nhập bằng 123123 hoạt động ngay. Đổi mật khẩu: đặt SEED_PASSWORD trong server/.env.
const ACCOUNTS = JSON.parse(readFileSync(new URL('./data/accounts.json', import.meta.url), 'utf8'))
const DEFAULT_PASSWORD = '123123'
const PASSWORD = process.env.SEED_PASSWORD || DEFAULT_PASSWORD
const SALT_ROUNDS = 10

// Dữ liệu mẫu của bản starter cũ — dọn đi để DB chỉ còn đúng 13 tài khoản và 8 sách thật.
const LEGACY_EMAILS = ['admin@demo.local', 'user@demo.local']
const LEGACY_BOOK = { title: 'Sách mẫu', author: 'Nhóm dự án' }

export default async function seedCore(prisma) {
  if (process.env.NODE_ENV === 'production' && PASSWORD === DEFAULT_PASSWORD) {
    console.warn(
      '  ⚠ NODE_ENV=production nhưng vẫn dùng mật khẩu mặc định — nên đặt SEED_PASSWORD.',
    )
  }

  const legacyUsers = await prisma.user.deleteMany({ where: { email: { in: LEGACY_EMAILS } } })
  const legacyBooks = await prisma.book.deleteMany({ where: LEGACY_BOOK })

  let created = 0
  let updated = 0
  for (const { email, name, role, joinedAt } of ACCOUNTS) {
    const existing = await prisma.user.findUnique({ where: { email } })
    if (!existing) {
      await prisma.user.create({
        data: {
          email,
          name,
          role,
          passwordHash: await bcrypt.hash(PASSWORD, SALT_ROUNDS),
          createdAt: new Date(joinedAt),
        },
      })
      created++
      continue
    }
    // Chạy lại: đồng bộ tên/vai trò; chỉ băm lại mật khẩu khi nó không còn khớp PASSWORD.
    const data = { name, role }
    if (!(await bcrypt.compare(PASSWORD, existing.passwordHash))) {
      data.passwordHash = await bcrypt.hash(PASSWORD, SALT_ROUNDS)
    }
    await prisma.user.update({ where: { email }, data })
    updated++
  }

  const admins = ACCOUNTS.filter((a) => a.role === 'ADMIN').length
  console.log(
    `  ${ACCOUNTS.length} tài khoản (${admins} ADMIN, ${ACCOUNTS.length - admins} USER): ` +
      `${created} tạo mới, ${updated} đồng bộ · mật khẩu chung: ` +
      (process.env.SEED_PASSWORD ? 'lấy từ SEED_PASSWORD' : DEFAULT_PASSWORD),
  )
  if (legacyUsers.count || legacyBooks.count) {
    console.log(
      `  đã dọn dữ liệu mẫu cũ: ${legacyUsers.count} tài khoản, ${legacyBooks.count} sách`,
    )
  }
}
