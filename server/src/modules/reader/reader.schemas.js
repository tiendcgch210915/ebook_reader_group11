import { z } from 'zod'

const positiveInt = (key) => z.int32({ error: key }).min(1, key)
const param = (key) =>
  z.string({ error: key }).regex(/^\d+$/, key).transform(Number).pipe(positiveInt(key))
const bookId = param('reader:validation.bookId')
const chapterKey = 'reader:validation.chapterNo'
const positionKey = 'reader:validation.position'
const limitKey = 'reader:validation.limit'

export const bookParams = z.object({ bookId })
export const chapterParams = z.object({ bookId, chapterNo: param(chapterKey) })
export const listQuery = z.object({
  limit: param(limitKey).pipe(z.number().max(20, limitKey)).default(6),
})
export const progressBody = z.object({
  chapterNo: positiveInt(chapterKey),
  position: z.number({ error: positionKey }).min(0, positionKey).max(100000, positionKey),
})
