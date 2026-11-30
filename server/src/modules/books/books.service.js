import { AppError } from '../../core/errors.js'
import { prisma } from '../../core/prisma.js'

const sortOrders = {
  newest: [{ createdAt: 'desc' }, { id: 'desc' }],
  oldest: [{ createdAt: 'asc' }, { id: 'asc' }],
  title_asc: [{ title: 'asc' }, { id: 'asc' }],
  title_desc: [{ title: 'desc' }, { id: 'asc' }],
  author_asc: [{ author: 'asc' }, { id: 'asc' }],
}

const bookFields = {
  id: true,
  title: true,
  author: true,
  coverUrl: true,
  language: true,
  createdAt: true,
  genres: { select: { genre: { select: { id: true, name: true, slug: true } } } },
}

function flattenGenres({ genres, ...book }) {
  return { ...book, genres: genres.map((entry) => entry.genre) }
}

export async function listBooks({ search, genre, sort, page, limit }) {
  // Prisma's PostgreSQL contains filter uses LIKE patterns.
  const term = search?.replace(/[\\%_]/g, '\\$&')
  const match = { contains: term, mode: 'insensitive' }
  const where = {
    ...(term && { OR: [{ title: match }, { author: match }] }),
    ...(genre && { genres: { some: { genre: { slug: genre } } } }),
  }
  const [books, total] = await prisma.$transaction(
    [
      prisma.book.findMany({
        where,
        orderBy: sortOrders[sort],
        skip: Math.min((page - 1) * limit, Number.MAX_SAFE_INTEGER),
        take: limit,
        select: { ...bookFields, _count: { select: { chapters: true } } },
      }),
      prisma.book.count({ where }),
    ],
    { isolationLevel: 'RepeatableRead' },
  )

  return {
    items: books.map(({ _count, ...book }) => ({
      ...flattenGenres(book),
      chapterCount: _count.chapters,
    })),
    page,
    limit,
    total,
  }
}

export async function getBook(id) {
  const book = await prisma.book.findUnique({
    where: { id },
    select: {
      ...bookFields,
      description: true,
      updatedAt: true,
      chapters: {
        orderBy: { chapterNo: 'asc' },
        select: { id: true, chapterNo: true, title: true },
      },
    },
  })

  if (!book) throw new AppError(404, 'Book not found', undefined, 'NOT_FOUND')
  return flattenGenres(book)
}
