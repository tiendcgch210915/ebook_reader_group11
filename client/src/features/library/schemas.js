import { z } from 'zod'

export const shelfStatus = z.enum(['WANT', 'READING', 'DONE'], {
  error: 'library:validation.status',
})
export const shelfFormSchema = z.object({
  status: z.union([shelfStatus, z.literal('')], { error: 'library:validation.status' }),
})
const textField = (key) => z.string({ error: key }).trim().min(1, key).max(2000, key)
export const editNoteSchema = z.object({ content: textField('library:validation.content') })
export const createNoteSchema = editNoteSchema.extend({
  quote: textField('library:validation.quote'),
  chapterId: z
    .int32({ error: 'library:validation.chapterId' })
    .min(1, 'library:validation.chapterId'),
})
