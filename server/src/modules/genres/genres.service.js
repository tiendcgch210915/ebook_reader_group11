import { prisma } from '../../core/prisma.js'

export async function listGenres() {
  const genres = await prisma.genre.findMany({
    orderBy: { name: 'asc' },
    select: { id: true, name: true, slug: true, _count: { select: { books: true } } },
  })

  return genres.map(({ _count, ...genre }) => ({ ...genre, bookCount: _count.books }))
}
