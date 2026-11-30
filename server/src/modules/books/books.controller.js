import * as service from './books.service.js'

export async function listBooks(req, res) {
  res.json(await service.listBooks(req.valid.query))
}

export async function getBook(req, res) {
  res.json(await service.getBook(req.valid.params.id))
}
