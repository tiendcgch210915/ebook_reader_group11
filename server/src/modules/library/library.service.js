import { AppError } from '../../core/errors.js'
import { prisma } from '../../core/prisma.js'

const shelfFields = { bookId: true, status: true, addedAt: true }

export function listShelf(userId) {
  return prisma.shelfItem.findMany({
    where: { userId },
    select: {
      ...shelfFields,
      book: { select: { id: true, title: true, author: true, coverUrl: true } },
    },
    orderBy: [{ addedAt: 'desc' }, { id: 'desc' }],
  })
}

export async function setShelf(userId, bookId, status) {
  try {
    return await prisma.shelfItem.upsert({
      where: { userId_bookId: { userId, bookId } },
      create: { userId, bookId, status },
      update: { status },
      select: shelfFields,
    })
  } catch (error) {
    if (error.code === 'P2003') throw new AppError(404, 'Book not found')
    throw error
  }
}

export function removeShelf(userId, bookId) {
  return prisma.shelfItem.delete({
    where: { userId_bookId: { userId, bookId } },
    select: { bookId: true },
  })
}

const noteFields = {
  id: true,
  chapterId: true,
  quote: true,
  content: true,
  sourceOffset: true,
  createdAt: true,
  updatedAt: true,
  chapter: {
    select: { chapterNo: true, title: true, book: { select: { id: true, title: true } } },
  },
}

function formatNote({ chapter: { book, ...chapter }, ...note }) {
  return { ...note, chapter, book }
}

export async function listNotes(userId, { chapterId, bookId }) {
  const rows = await prisma.note.findMany({
    where: { userId, chapterId, chapter: bookId == null ? undefined : { bookId } },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    take: bookId == null ? 200 : undefined,
    select: noteFields,
  })
  return rows.map(formatNote)
}

export async function createNote(userId, body) {
  try {
    const row = await prisma.note.create({
      data: { userId, ...body },
      select: noteFields,
    })
    return formatNote(row)
  } catch (error) {
    if (error.code === 'P2002' && body.requestId) {
      const existing = await prisma.note.findUnique({
        where: { userId_requestId: { userId, requestId: body.requestId } },
        select: noteFields,
      })
      if (existing) return formatNote(existing)
    }
    if (error.code === 'P2003') throw new AppError(404, 'Chapter not found')
    throw error
  }
}

export async function editNote(userId, id, content) {
  const row = await prisma.note.update({
    where: { id, userId },
    data: { content },
    select: noteFields,
  })
  return formatNote(row)
}

export function deleteNote(userId, id) {
  return prisma.note.delete({ where: { id, userId }, select: { id: true } })
}
