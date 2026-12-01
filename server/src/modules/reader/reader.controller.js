import * as service from './reader.service.js'

export async function readChapter(req, res) {
  res.json(await service.readChapter(req.valid.params))
}
export async function getProgress(req, res) {
  res.json(await service.getProgress(req.user.id, req.valid.params.bookId))
}
export async function saveProgress(req, res) {
  res.json(await service.saveProgress(req.user.id, req.valid.params.bookId, req.valid.body))
}
export async function listProgress(req, res) {
  res.json(await service.listProgress(req.user.id, req.valid.query.limit))
}
