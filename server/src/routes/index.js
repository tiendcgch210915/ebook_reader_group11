import { Router } from 'express'
import ai from '../modules/ai/ai.routes.js'
import audio from '../modules/audio/audio.routes.js'
import auth from '../modules/auth/auth.routes.js'
import books from '../modules/books/books.routes.js'
import chapters from '../modules/chapters/chapters.routes.js'
import genres from '../modules/genres/genres.routes.js'
import health from '../modules/health/health.routes.js'
import importer from '../modules/import/import.routes.js'
import library from '../modules/library/library.routes.js'
import reader from '../modules/reader/reader.routes.js'

// FILE CỦA TIEN — mỗi module tự khai báo đường dẫn đầy đủ (sau /api) trong *.routes.js của mình.
const router = Router()

router.use(
  health, // Tien — module mẫu
  auth, // Huy
  reader, // Huy
  library, // Huy
  books, // Dung
  genres, // Dung
  chapters, // Dung
  audio, // Tien
  ai, // Tien
  importer, // Tien
)

export default router
