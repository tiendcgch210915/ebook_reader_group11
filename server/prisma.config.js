import 'dotenv/config'
import { defineConfig } from 'prisma/config'

// DIRECT_URL = chuỗi kết nối TRỰC TIẾP của Neon (không có "-pooler"), chỉ Prisma CLI dùng.
// Không dùng env() để `prisma generate` vẫn chạy khi chưa có file .env (lúc npm install).
export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  datasource: { url: process.env.DIRECT_URL },
})
