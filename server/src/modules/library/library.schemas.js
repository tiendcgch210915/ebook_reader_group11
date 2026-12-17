import { z } from 'zod'

const key = (field) => `library:validation.${field}`
const positiveId = (field) => z.int32({ error: key(field) }).min(1, key(field))
const pathId = (field) =>
  z
    .string({ error: key(field) })
    .regex(/^\d+$/, key(field))
    .transform(Number)
    .pipe(positiveId(field))
const noteText = (field) =>
  z
    .string({ error: key(field) })
    .trim()
    .min(1, key(field))
    .max(2000, key(field))

export const bookParams = z.object({ bookId: pathId('bookId') })
export const noteParams = z.object({ id: pathId('id') })
export const shelfQuery = z.object({})
export const notesQuery = z.object({
  chapterId: pathId('chapterId').optional(),
  bookId: pathId('bookId').optional(),
})
// Missing or non-object bodies report the required fields through validate().
const body = (fields) =>
  z.preprocess(
    (value) => (value && typeof value === 'object' && !Array.isArray(value) ? value : {}),
    z.object(fields),
  )
export const shelfBody = body({
  status: z.enum(['WANT', 'READING', 'DONE'], { error: key('status') }),
})
const content = noteText('content')
export const editNoteBody = body({ content })
export const createNoteBody = body({
  chapterId: positiveId('chapterId'),
  quote: noteText('quote'),
  content,
  sourceOffset: z
    .int32({ error: key('sourceOffset') })
    .min(0, key('sourceOffset'))
    .optional(),
  requestId: z.uuid({ error: key('requestId') }).optional(),
})
