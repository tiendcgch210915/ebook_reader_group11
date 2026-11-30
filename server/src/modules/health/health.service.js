import { prisma } from '../../core/prisma.js'

// Service: nghiệp vụ + truy cập DB. Không biết gì về req/res.
export async function check() {
  await prisma.$queryRaw`SELECT 1`
  return { status: 'ok', db: 'up', time: new Date().toISOString() }
}
