import { AppError } from '../../core/errors.js'
import { prisma } from '../../core/prisma.js'

const details = {
  genres: { select: { genre: { select: { id: true, name: true, slug: true } } } },
  chapters: { orderBy: { chapterNo: 'asc' }, select: { id: true, chapterNo: true, title: true } },
}

function flatten({ genres, ...book }) {
  return { ...book, genres: genres.map((link) => link.genre) }
}

export async function saveBook(id, { genreIds, ...metadata }) {
  try {
    return await prisma.$transaction(async (tx) => {
      if (id !== undefined) {
        // Serialize concurrent replacements, including updates that only change links.
        const locked = await tx.$queryRaw`SELECT id FROM books WHERE id = ${id} FOR UPDATE`
        if (!locked.length) throw new AppError(404, 'Book not found')
        const book = flatten(await tx.book.findUniqueOrThrow({ where: { id }, include: details }))
        const sameGenres =
          book.genres.length === genreIds.length &&
          book.genres.every((g) => genreIds.includes(g.id))
        if (sameGenres && Object.entries(metadata).every(([field, value]) => book[field] === value))
          return book
      }
      const links = { createMany: { data: genreIds.map((genreId) => ({ genreId })) } }
      const saved =
        id === undefined
          ? await tx.book.create({ data: { ...metadata, genres: links }, include: details })
          : await tx.book.update({
              where: { id },
              data: { ...metadata, genres: { deleteMany: {}, ...links } },
              include: details,
            })
      return flatten(saved)
    })
  } catch (error) {
    if (error.code === 'P2003')
      throw new AppError(400, 'Genre not found', undefined, 'GENRE_NOT_FOUND')
    throw error
  }
}

export async function deleteBook(id) {
  await prisma.book.delete({ where: { id } })
}
