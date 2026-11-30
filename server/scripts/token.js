import { signToken } from '../src/core/jwt.js'
import { prisma } from '../src/core/prisma.js'

// npm run -s token -- admin   |   npm run -s token -- user
const which = process.argv[2] === 'admin' ? 'admin' : 'user'
const user = await prisma.user.findUnique({ where: { email: `${which}@demo.local` } })
await prisma.$disconnect()

if (!user) {
  console.error('Chưa có tài khoản demo — chạy trước: npm run db:seed')
  process.exit(1)
}
console.log(signToken(user))
