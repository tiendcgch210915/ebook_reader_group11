import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from '../../generated/prisma/client.ts'
import { config } from './config.js'

// Prisma 7 bắt buộc dùng driver adapter. Ứng dụng kết nối bằng DATABASE_URL (pooled).
const adapter = new PrismaPg({ connectionString: config.DATABASE_URL })

export const prisma = new PrismaClient({ adapter })
