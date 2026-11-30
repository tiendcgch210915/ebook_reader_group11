import { z } from 'zod'

const validation = 'catalog:validation'

function integer(pattern, schema, error) {
  return z.string({ error }).regex(pattern, error).transform(Number).pipe(schema)
}

export const booksQuerySchema = z.object({
  search: z
    .string({ error: `${validation}.search` })
    .trim()
    .normalize('NFC')
    .max(100, `${validation}.search`)
    .optional(),
  genre: z
    .string({ error: `${validation}.genre` })
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, `${validation}.genre`)
    .optional(),
  sort: z
    .enum(['newest', 'oldest', 'title_asc', 'title_desc', 'author_asc'], {
      error: `${validation}.sort`,
    })
    .default('newest'),
  page: integer(
    /^\d+$/,
    z.int({ error: `${validation}.page` }).min(1, `${validation}.page`),
    `${validation}.page`,
  ).default(1),
  limit: integer(
    /^\d+$/,
    z
      .int({ error: `${validation}.limit` })
      .min(1, `${validation}.limit`)
      .max(50, `${validation}.limit`),
    `${validation}.limit`,
  ).default(12),
})

export const bookParamsSchema = z.object({
  id: integer(/^-?\d+$/, z.int32({ error: `${validation}.id` }), `${validation}.id`),
})
