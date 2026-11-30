import { z } from 'zod'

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
