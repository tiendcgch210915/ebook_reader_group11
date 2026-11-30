import { AppError } from '../../core/errors.js'
import { prisma } from '../../core/prisma.js'
import { genreSlug } from './genres.admin.schemas.js'

export async function saveGenre(id, { name }) {
  const data = { name, slug: genreSlug(name) }
  const include = { _count: { select: { books: true } } }
  try {
    const { _count, ...genre } =
      id === undefined
        ? await prisma.genre.create({ data, include })
        : await prisma.genre.update({ where: { id }, data, include })
    return { ...genre, bookCount: _count.books }
  } catch (error) {
    if (error.code === 'P2002')
      throw new AppError(409, 'Genre already exists', undefined, 'GENRE_EXISTS')
    throw error
  }
}

export async function deleteGenre(id) {
  await prisma.genre.delete({ where: { id } })
}
