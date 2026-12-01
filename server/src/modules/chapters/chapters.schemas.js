import { z } from 'zod'

import { pathId } from '../books/books.admin.schemas.js'

export const bookParams = z.object({ bookId: pathId })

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
