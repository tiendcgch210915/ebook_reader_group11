import { Router } from 'express'
import { requireAuth } from '../../core/auth.js'
import { validate } from '../../core/validate.js'
import * as controller from './library.controller.js'
import {
  bookParams,
  createNoteBody,
  editNoteBody,
  noteParams,
  notesQuery,
  shelfBody,
  shelfQuery,
} from './library.schemas.js'

const router = Router()
const book = validate(bookParams, 'params')
const note = validate(noteParams, 'params')

router.get('/me/shelf', requireAuth, validate(shelfQuery, 'query'), controller.listShelf)
router.put('/me/shelf/:bookId', requireAuth, book, validate(shelfBody, 'body'), controller.setShelf)
router.delete('/me/shelf/:bookId', requireAuth, book, controller.removeShelf)

router.get('/me/notes', requireAuth, validate(notesQuery, 'query'), controller.listNotes)
router.post('/me/notes', requireAuth, validate(createNoteBody, 'body'), controller.createNote)
router.patch(
  '/me/notes/:id',
  requireAuth,
  note,
  validate(editNoteBody, 'body'),
  controller.editNote,
)
router.delete('/me/notes/:id', requireAuth, note, controller.deleteNote)

export default router
