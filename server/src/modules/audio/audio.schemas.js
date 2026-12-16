import { z } from 'zod'

// Messages are i18n keys (client namespace "audio"), like the other modules.
const key = (field) => `audio:validation.${field}`

const positiveInt = (field) =>
  z
    .string({ error: key(field) })
    .regex(/^\d+$/, key(field))
    .transform(Number)
    .pipe(z.int32({ error: key(field) }).positive(key(field)))

export const chapterParams = z.object({ id: positiveInt('id') })

export const adminListQuery = z.object({
  search: z
    .string({ error: key('search') })
    .trim()
    .normalize('NFC')
    .max(100, key('search'))
    .optional(),
  bookId: positiveInt('bookId').optional(),
  status: z
    .enum(['none', 'pending', 'ready', 'failed', 'outdated'], { error: key('status') })
    .optional(),
  page: positiveInt('page').default(1),
  limit: positiveInt('limit')
    .pipe(z.number().max(50, key('limit')))
    .default(20),
})

// No body at all means the defaults.
export const generateBody = z
  .object({
    voice: z.enum(['default', 'hd'], { error: key('voice') }).default('default'),
    force: z.boolean({ error: key('force') }).default(false),
  })
  .prefault({})
