import { z } from 'zod'

export const pathId = z.string().regex(/^\d+$/).transform(Number).pipe(z.int32().positive())
export const idParams = z.object({ id: pathId })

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
