import 'dotenv/config'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { z } from 'zod'

const optionalText = z
  .string()
  .trim()
  .optional()
  .transform((value) => value || undefined)

function parseMailFrom(value = '') {
  const namedAddress = /^(.*?)\s*<([^<>]+)>$/.exec(value)
  return {
    name: namedAddress?.[1].trim().replace(/^"(.*)"$/, '$1') || 'Ebook AI',
    email: (namedAddress?.[2] ?? value).trim(),
  }
}

const schema = z
  .object({
    NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
    PORT: z.coerce.number().int().positive().default(3000),
    DATABASE_URL: z.string().min(1, 'thiếu DATABASE_URL'),
    JWT_SECRET: z.string().min(16, 'JWT_SECRET phải dài ≥ 16 ký tự'),
    JWT_EXPIRES_IN: z.string().default('7d'),
    MAIL_DRIVER: z.enum(['smtp', 'brevo', 'console']).optional(),
    MAIL_FROM: optionalText,
    SMTP_HOST: optionalText,
    SMTP_PORT: optionalText,
    SMTP_USER: optionalText,
    SMTP_PASS: z.string().optional(),
    BREVO_API_KEY: optionalText,
    // Phần của Tien — để trống thì tính năng tương ứng tự tắt
    GOOGLE_APPLICATION_CREDENTIALS: optionalText,
    GCS_BUCKET: optionalText,
    TTS_VOICE: optionalText.transform((value) => value ?? 'vi-VN-Wavenet-A'),
    TTS_VOICE_HD: optionalText,
    TTS_MAX_CHARS_PER_DAY: z.coerce.number().int().positive().default(100000),
    GEMINI_API_KEY: z.string().optional(),
    AI_MAX_REQUESTS_PER_HOUR: z.coerce.number().int().positive().default(30),
  })
  .superRefine((env, ctx) => {
    const issue = (key, message) => ctx.addIssue({ code: 'custom', path: [key], message })
    if (env.MAIL_DRIVER === 'console' && env.NODE_ENV === 'production') {
      issue('MAIL_DRIVER', 'The console mail driver is disabled in production.')
    }
    if (env.MAIL_DRIVER !== 'smtp' && env.MAIL_DRIVER !== 'brevo') return

    if (
      /[\r\n]/.test(env.MAIL_FROM ?? '') ||
      !z.email().safeParse(parseMailFrom(env.MAIL_FROM).email).success
    ) {
      issue('MAIL_FROM', 'Set a sender email address for the selected mail driver.')
    }
    if (env.MAIL_DRIVER === 'brevo') {
      if (!env.BREVO_API_KEY) issue('BREVO_API_KEY', 'Required for the Brevo mail driver.')
      return
    }

    if (!env.SMTP_HOST || !/^[a-z\d.:-]+$/i.test(env.SMTP_HOST)) {
      issue('SMTP_HOST', 'Set the hostname or IP address of the SMTP server.')
    }
    if (
      !/^\d+$/.test(env.SMTP_PORT ?? '') ||
      Number(env.SMTP_PORT) < 1 ||
      Number(env.SMTP_PORT) > 65535
    ) {
      issue('SMTP_PORT', 'Set an SMTP port between 1 and 65535.')
    }
    if (!env.SMTP_USER) issue('SMTP_USER', 'Required for the SMTP mail driver.')
    if (!env.SMTP_PASS?.trim()) issue('SMTP_PASS', 'Required for the SMTP mail driver.')
  })
// An empty value counts as unset, so it falls back to the default.
const withDefault = (inner, fallback) =>
  optionalText.pipe(inner.optional()).transform((value) => value ?? fallback)

const schema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  DATABASE_URL: z.string().min(1, 'thiếu DATABASE_URL'),
  JWT_SECRET: z.string().min(16, 'JWT_SECRET phải dài ≥ 16 ký tự'),
  JWT_EXPIRES_IN: z.string().default('7d'),
  // Phần của Tien — để trống thì tính năng tương ứng tự tắt
  GOOGLE_APPLICATION_CREDENTIALS: optionalText,
  GCS_BUCKET: optionalText,
  TTS_VOICE: optionalText.transform((value) => value ?? 'vi-VN-Wavenet-A'),
  TTS_VOICE_HD: optionalText,
  TTS_MAX_CHARS_PER_DAY: z.coerce.number().int().positive().default(100000),
  // AI (F7): OpenAI is the primary provider and Claude the fallback; with no key the AI is off.
  OPENAI_API_KEY: optionalText,
  OPENAI_MODEL: withDefault(z.string(), 'gpt-6-luna'),
  OPENAI_REASONING_EFFORT: withDefault(
    z.enum(['none', 'low', 'medium', 'high', 'xhigh', 'max']),
    'low',
  ),
  ANTHROPIC_API_KEY: optionalText,
  ANTHROPIC_MODEL: withDefault(z.string(), 'claude-sonnet-5-5'),
  AI_FALLBACK_MAX_PER_DAY: withDefault(z.coerce.number().int().nonnegative(), 50),
  AI_MAX_REQUESTS_PER_HOUR: z.coerce.number().int().positive().default(30),
})

const parsed = schema.safeParse(process.env)
if (!parsed.success) {
  console.error('Biến môi trường không hợp lệ (xem server/.env.example):')
  for (const i of parsed.error.issues) console.error(`  - ${i.path.join('.')}: ${i.message}`)
  process.exit(1)
}

export const config = parsed.data
export const mailDriver =
  config.MAIL_DRIVER ?? (config.NODE_ENV === 'production' ? 'disabled' : 'console')
export const mailSender = parseMailFrom(config.MAIL_FROM)

// Audio (F5). Google clients read GOOGLE_APPLICATION_CREDENTIALS themselves, so a relative
// path is resolved against server/ and written back before any client is created.
const serverDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const keyFile = config.GOOGLE_APPLICATION_CREDENTIALS
  ? path.resolve(serverDir, config.GOOGLE_APPLICATION_CREDENTIALS)
  : undefined
if (keyFile)
  process.env.GOOGLE_APPLICATION_CREDENTIALS = config.GOOGLE_APPLICATION_CREDENTIALS = keyFile

function isFile(file) {
  try {
    return fs.statSync(file).isFile()
  } catch {
    return false
  }
}

// Names of what is missing, never values: GOOGLE_APPLICATION_CREDENTIALS | KEY_FILE | GCS_BUCKET
export const audioMissing = Object.freeze(
  [
    !keyFile && 'GOOGLE_APPLICATION_CREDENTIALS',
    keyFile && !isFile(keyFile) && 'KEY_FILE',
    !config.GCS_BUCKET && 'GCS_BUCKET',
  ].filter(Boolean),
)
export const audioReady = audioMissing.length === 0

const missingText = {
  GOOGLE_APPLICATION_CREDENTIALS: 'GOOGLE_APPLICATION_CREDENTIALS is empty',
  KEY_FILE: 'key file not found',
  GCS_BUCKET: 'GCS_BUCKET is empty',
}

// Called once by the audio module when the API starts (not on import, so scripts such as
// `npm run -s token` keep a clean stdout).
export function logAudioStatus() {
  console.log(
    audioReady
      ? 'Audio: enabled'
      : `Audio: disabled (${audioMissing.map((item) => missingText[item]).join(', ')})`,
  )
}

// AI (F7). The first provider with a key is the primary; the second, if any, is the fallback.
export const aiProviders = Object.freeze(
  [
    config.OPENAI_API_KEY && { name: 'openai', model: config.OPENAI_MODEL },
    config.ANTHROPIC_API_KEY && { name: 'anthropic', model: config.ANTHROPIC_MODEL },
  ].filter(Boolean),
)
export const aiReady = aiProviders.length > 0

// Called once by the AI module when the API starts, like logAudioStatus. Names only, never keys.
export function logAiStatus() {
  if (!aiReady) return console.log('AI: disabled (no API key)')
  const [primary, fallback] = aiProviders.map(({ name, model }) => `${name}:${model}`)
  console.log(`AI: enabled (primary ${primary}, fallback ${fallback ?? 'none'})`)
}
