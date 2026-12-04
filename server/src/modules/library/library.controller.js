import * as service from './library.service.js'

export async function listShelf(req, res) {
  res.json({ items: await service.listShelf(req.user.id) })
}

export async function setShelf(req, res) {
  res.json(await service.setShelf(req.user.id, req.valid.params.bookId, req.valid.body.status))
}

export async function removeShelf(req, res) {
  await service.removeShelf(req.user.id, req.valid.params.bookId)
  res.sendStatus(204)
}

export async function listNotes(req, res) {
  res.json({ items: await service.listNotes(req.user.id, req.valid.query.chapterId) })
}

export async function createNote(req, res) {
  res.status(201).json(await service.createNote(req.user.id, req.valid.body))
}

export async function editNote(req, res) {
  res.json(await service.editNote(req.user.id, req.valid.params.id, req.valid.body.content))
}

export async function deleteNote(req, res) {
  await service.deleteNote(req.user.id, req.valid.params.id)
  res.sendStatus(204)
}
