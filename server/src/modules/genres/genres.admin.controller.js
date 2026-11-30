import * as service from './genres.admin.service.js'

export async function createGenre(req, res) {
  res.status(201).json(await service.saveGenre(undefined, req.valid.body))
}

export async function updateGenre(req, res) {
  res.json(await service.saveGenre(req.valid.params.id, req.valid.body))
}

export async function deleteGenre(req, res) {
  await service.deleteGenre(req.valid.params.id)
  res.sendStatus(204)
}
