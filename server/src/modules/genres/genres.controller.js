import * as service from './genres.service.js'

export async function listGenres(req, res) {
  res.json(await service.listGenres())
}
