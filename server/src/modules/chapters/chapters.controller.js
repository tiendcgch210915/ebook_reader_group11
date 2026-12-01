import * as service from './chapters.service.js'

export async function createChapter(req, res) {
  res.status(201).json(await service.createChapter(req.valid.params.bookId, req.valid.body))
}

export async function getChapter(req, res) {
  res.json(await service.getChapter(req.valid.params.id))
}

export async function updateChapter(req, res) {
  res.json(await service.updateChapter(req.valid.params.id, req.valid.body))
}

export async function deleteChapter(req, res) {
  await service.deleteChapter(req.valid.params.id)
  res.sendStatus(204)
}
