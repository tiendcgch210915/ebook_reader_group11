import { AppError } from '../../core/errors.js'
import { prisma } from '../../core/prisma.js'

const bookFields = { id: true, title: true, author: true, coverUrl: true }
const chapterFields = { chapterNo: true, title: true }
const progressFields = { bookId: true, chapterNo: true, position: true, updatedAt: true }
const chapterOrder = { chapterNo: 'asc' }
const progressSelect = {
  ...progressFields,
  book: {
    select: {
      ...bookFields,
      chapters: { orderBy: chapterOrder, select: { id: true, ...chapterFields } },
    },
  },
}

export async function readChapter({ bookId, chapterNo }) {
  const result = await prisma.chapter.findUnique({
    where: { bookId_chapterNo: { bookId, chapterNo } },
    select: {
      id: true,
      ...chapterFields,
      content: true,
      book: {
        select: {
          ...bookFields,
          language: true,
          chapters: { orderBy: chapterOrder, select: chapterFields },
        },
      },
    },
  })
  if (!result) throw new AppError(404, 'Chapter not found')
  const {
    book: { chapters, ...book },
    ...chapter
  } = result
  const index = chapters.findIndex((item) => item.chapterNo === chapterNo)
  return {
    book,
    chapter,
    prev: chapters[index - 1] ?? null,
    next: chapters[index + 1] ?? null,
    chapters,
  }
}

function resolveProgress(row) {
  if (!row) return null
  const {
    book: { chapters, ...book },
    ...progress
  } = row
  const chapter = chapters.find((item) => item.chapterNo >= row.chapterNo) ?? chapters.at(-1)
  if (!chapter) return null
  return {
    ...progress,
    chapterNo: chapter.chapterNo,
    position: chapter.chapterNo === row.chapterNo ? row.position : 0,
    book,
    chapter,
  }
}

export async function getProgress(userId, bookId) {
  const row = resolveProgress(
    await prisma.readingProgress.findUnique({
      where: { userId_bookId: { userId, bookId } },
      select: progressSelect,
    }),
  )
  return (
    row && { bookId, chapterNo: row.chapterNo, position: row.position, updatedAt: row.updatedAt }
  )
}

export function saveProgress(userId, bookId, data) {
  return prisma.$transaction(async (tx) => {
    const chapter = await tx.chapter.findUnique({
      where: { bookId_chapterNo: { bookId, chapterNo: data.chapterNo } },
      select: { id: true },
    })
    if (!chapter) throw new AppError(404, 'Chapter not found')
    return tx.readingProgress.upsert({
      where: { userId_bookId: { userId, bookId } },
      create: { userId, bookId, ...data },
      update: data,
      select: progressFields,
    })
  })
}

export async function listProgress(userId, limit) {
  const rows = await prisma.readingProgress.findMany({
    where: { userId, book: { chapters: { some: {} } } },
    orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
    take: limit,
    select: progressSelect,
  })
  return { items: rows.map(resolveProgress).filter(Boolean) }
}
