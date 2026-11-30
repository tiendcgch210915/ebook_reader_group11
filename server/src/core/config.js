import 'dotenv/config'
import { z } from 'zod'

const schema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  DATABASE_URL: z.string().min(1, 'thiếu DATABASE_URL'),
  JWT_SECRET: z.string().min(16, 'JWT_SECRET phải dài ≥ 16 ký tự'),
  JWT_EXPIRES_IN: z.string().default('7d'),
  // Phần của Tien — để trống thì tính năng tương ứng tự tắt
  GOOGLE_APPLICATION_CREDENTIALS: z.string().optional(),
  GCS_BUCKET: z.string().optional(),
  TTS_VOICE: z.string().default('vi-VN-Wavenet-A'),
  TTS_MAX_CHARS_PER_DAY: z.coerce.number().int().positive().default(100000),
  GEMINI_API_KEY: z.string().optional(),
  AI_MAX_REQUESTS_PER_HOUR: z.coerce.number().int().positive().default(30),
})

const parsed = schema.safeParse(process.env)
if (!parsed.success) {
  console.error('Biến môi trường không hợp lệ (xem server/.env.example):')
  for (const i of parsed.error.issues) console.error(`  - ${i.path.join('.')}: ${i.message}`)
  process.exit(1)
}

export const config = parsed.data
