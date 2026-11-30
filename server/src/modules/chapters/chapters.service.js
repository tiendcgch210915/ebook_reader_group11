import { AppError } from '../../core/errors.js'
import { prisma } from '../../core/prisma.js'

function handleNumberConflict(error) {
  if (error.code === 'P2002')
    throw new AppError(409, 'Chapter number already exists', undefined, 'CHAPTER_NO_EXISTS')
  throw error
}

export async function createChapter(bookId, { chapterNo, ...fields }) {
  try {
    return await prisma.$transaction(async (tx) => {
      // Lock the parent before reading the maximum so concurrent appends get distinct numbers.
      const books = await tx.$queryRaw`SELECT id FROM books WHERE id = ${bookId} FOR UPDATE`
      if (!books.length) throw new AppError(404, 'Book not found')
      if (chapterNo === undefined) {
        const { _max } = await tx.chapter.aggregate({
          where: { bookId },
          _max: { chapterNo: true },
        })
        chapterNo = (_max.chapterNo ?? 0) + 1
        if (chapterNo > 2147483647)
          throw new AppError(409, 'No next chapter number', undefined, 'CHAPTER_NO_EXISTS')
      }
      return tx.chapter.create({ data: { bookId, chapterNo, ...fields } })
    })
  } catch (error) {
    handleNumberConflict(error)
  }
}

export function getChapter(id) {
  return prisma.chapter.findUniqueOrThrow({ where: { id } })
}

export async function updateChapter(id, data) {
  try {
    return await prisma.chapter.update({ where: { id }, data })
  } catch (error) {
    handleNumberConflict(error)
  }
}

export async function deleteChapter(id) {
  await prisma.chapter.delete({ where: { id } })
}
