import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

// Nguồn dữ liệu (xem seed/README.md):
//   data/genres.json                    → danh sách thể loại
//   data/books/<NN-slug>/book.json      → thông tin sách
//   data/books/<NN-slug>/01.txt, 02.txt → mỗi file là một chương
const DATA_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), 'data')
const BOOKS_DIR = path.join(DATA_DIR, 'books')

const readJson = (file) => JSON.parse(readFileSync(file, 'utf8'))

// Chương: dòng 1 = tiêu đề (KHÔNG kèm "Chương N" — giao diện tự ghép), phần còn lại = nội dung.
// Nội dung là văn bản thuần, các đoạn cách nhau đúng một dòng trống.
function readChapter(file) {
  const lines = readFileSync(file, 'utf8')
    .replace(/^\uFEFF/, '')
    .replace(/\r\n?/g, '\n')
    .split('\n')
  const title = lines[0].trim()
  const content = lines
    .slice(1)
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
  if (!title || !content) throw new Error(`Chương trống hoặc thiếu tiêu đề: ${file}`)
  return { title, content }
}

function loadBooks() {
  return readdirSync(BOOKS_DIR, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort()
    .map((dir) => {
      const folder = path.join(BOOKS_DIR, dir)
      const meta = readJson(path.join(folder, 'book.json'))
      const chapters = readdirSync(folder)
        .filter((name) => /^\d+\.txt$/.test(name))
        .sort()
        .map((name) => ({
          chapterNo: Number.parseInt(name, 10),
          ...readChapter(path.join(folder, name)),
        }))
      if (chapters.length === 0) throw new Error(`${dir}: chưa có chương nào`)
      chapters.forEach((chapter, i) => {
        if (chapter.chapterNo !== i + 1) {
          throw new Error(`${dir}: số chương phải liên tục từ 1 (đang thiếu chương ${i + 1})`)
        }
      })
      return { ...meta, chapters }
    })
}

export default async function seedBooks(prisma) {
  // Đọc và kiểm tra toàn bộ dữ liệu trước khi ghi DB: lỗi thì dừng, không ghi nửa chừng.
  const genres = readJson(path.join(DATA_DIR, 'genres.json'))
  const books = loadBooks()
  const known = new Set(genres.map((genre) => genre.slug))
  for (const book of books) {
    for (const slug of book.genres) {
      if (!known.has(slug))
        throw new Error(`"${book.title}": thể loại "${slug}" không có trong genres.json`)
    }
  }

  const genreIds = new Map()
  for (const { name, slug } of genres) {
    const genre = await prisma.genre.upsert({
      where: { slug },
      update: { name },
      create: { name, slug },
    })
    genreIds.set(slug, genre.id)
  }

  let chapterCount = 0
  for (const { title, author, description, coverUrl, language, publishedAt, ...rest } of books) {
    // Khóa tự nhiên của sách: (title, author). Không gán id thủ công.
    const fields = { description, coverUrl, language: language ?? 'vi' }
    const found = await prisma.book.findFirst({ where: { title, author } })
    const book = found
      ? await prisma.book.update({ where: { id: found.id }, data: fields })
      : await prisma.book.create({
          data: { title, author, ...fields, createdAt: new Date(publishedAt) },
        })

    const ids = rest.genres.map((slug) => genreIds.get(slug))
    await prisma.bookGenre.deleteMany({ where: { bookId: book.id, genreId: { notIn: ids } } })
    await prisma.bookGenre.createMany({
      data: ids.map((genreId) => ({ bookId: book.id, genreId })),
      skipDuplicates: true,
    })

    for (const chapter of rest.chapters) {
      await prisma.chapter.upsert({
        where: { bookId_chapterNo: { bookId: book.id, chapterNo: chapter.chapterNo } },
        update: { title: chapter.title, content: chapter.content },
        create: { bookId: book.id, ...chapter },
      })
    }
    chapterCount += rest.chapters.length
  }

  console.log(
    `  ${genres.length} thể loại · ${books.length} sách · ${chapterCount} chương (chưa có audio)`,
  )
}
