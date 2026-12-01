import { z } from 'zod'

const key = (field) => 'admin-books:validation.' + field

export function isCoverUrl(value) {
  if (!value) return true
  if (/[\s\\\p{Cc}]/u.test(value)) return false
  if (value.startsWith('/')) {
    try {
      const path = decodeURIComponent(value.split(/[?#]/, 1)[0])
      return (
        !path.startsWith('//') &&
        !/[\\\s\p{Cc}]/u.test(path) &&
        !value.includes('..') &&
        !path.includes('..')
      )
    } catch {
      return false
    }
  }
  return /^https?:\/\/[^/\\?#]/i.test(value) && URL.canParse(value)
}

export const bookSchema = z.object({
  title: z.string().trim().min(1, key('title')).max(200, key('title')),
  author: z.string().trim().min(1, key('author')).max(120, key('author')),
  description: z
    .string()
    .max(5000, key('description'))
    .nullish()
    .transform((value) => value || null),
  coverUrl: z
    .string()
    .max(500, key('coverUrl'))
    .refine(isCoverUrl, key('coverUrl'))
    .nullish()
    .transform((value) => value || null),
  language: z
    .string()
    .regex(/^[a-z]{2,5}$/i, key('language'))
    .default('vi'),
  genreIds: z
    .array(z.int32().positive())
    .max(10, key('genres'))
    .refine((ids) => new Set(ids).size === ids.length, key('genres')),
})

export function genreSlug(name) {
  return name
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}+/gu, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

export const genreSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'admin-books:validation.genreName')
    .max(50, 'admin-books:validation.genreName')
    .refine((name) => Boolean(genreSlug(name)), 'admin-books:validation.genreName'),
})

const chapterTitle = 'admin-books:validation.chapterTitle'
const chapterText = 'admin-books:validation.content'
const numberError = 'admin-books:validation.chapterNo'

// Reject explicit markup while allowing ordinary punctuation in prose and dialogue.
const markup =
  /<\/?[a-z][\w:-]*(?:\s[^<>]*)?\/?>|<!--|^[ \t]*(?:#{1,6}\s|`{3}|~~~|>\s|[-*+]\s)|\[[^[\]\n]+\]\([^()\n]+\)|\*\*[^*\n]+\*\*/im

export const chapterSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, chapterTitle)
    .max(200, chapterTitle)
    .refine((title) => !/^(?:chapter|chương)\s+\d+(?=\s|[.:—–-]|$)/iu.test(title), chapterTitle),
  content: z
    .string()
    .max(200000, chapterText)
    .transform((text) =>
      text
        .replace(/\r\n?/g, '\n')
        .trim()
        .replace(/\n{3,}/g, '\n\n'),
    )
    .pipe(
      z
        .string()
        .min(1, chapterText)
        .refine((text) => !markup.test(text), chapterText),
    ),
  chapterNo: z.int32({ error: numberError }).min(1, numberError).optional(),
})
