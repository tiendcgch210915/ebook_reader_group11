import { signToken } from '../src/core/jwt.js'
import { prisma } from '../src/core/prisma.js'

// npm run -s token --prefix server -- admin | user (mặc định) | email đầy đủ
// admin → admin1@demo.local, user → user01@demo.local
const aliases = new Map([
  ['admin', 'admin1@demo.local'],
  ['user', 'user01@demo.local'],
])
const account = process.argv[2] ?? 'user'
const email = aliases.get(account) ?? account
const user = await prisma.user.findUnique({ where: { email } })
await prisma.$disconnect()

if (!user) {
  console.error('Chưa có tài khoản demo — chạy trước: npm run db:seed')
  process.exit(1)
}
console.log(signToken(user))
