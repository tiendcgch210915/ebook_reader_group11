import { z } from 'zod'

// Messages are i18n keys (client namespace "ai"), like the other modules.
const key = (field) => `ai:validation.${field}`

const chapterId = z.int32({ error: key('chapterId') }).min(1, key('chapterId'))
const lang = z.enum(['vi', 'en'], { error: key('lang') })

export const chapterParams = z.object({
  chapterId: z
    .string({ error: key('chapterId') })
    .regex(/^\d+$/, key('chapterId'))
    .transform(Number)
    .pipe(chapterId),
})

export const explainBody = z.object({
  chapterId,
  text: z.string({ error: key('text') }).trim().min(1, key('text')).max(2000, key('text')),
  mode: z.enum(['explain', 'keyIdeas', 'translate'], { error: key('mode') }).default('explain'),
  lang,
})

export const summarizeBody = z.object({
  chapterId,
  force: z.boolean({ error: key('force') }).default(false),
})

export const askBody = z.object({
  chapterId,
  question: z
    .string({ error: key('question') })
    .trim()
    .min(3, key('question'))
    .max(500, key('question')),
  lang,
})
