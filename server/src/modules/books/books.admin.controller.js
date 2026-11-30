import * as service from './books.admin.service.js'

export async function createBook(req, res) {
  res.status(201).json(await service.saveBook(undefined, req.valid.body))
}

export async function updateBook(req, res) {
  res.json(await service.saveBook(req.valid.params.id, req.valid.body))
}

export async function deleteBook(req, res) {
  await service.deleteBook(req.valid.params.id)
  res.sendStatus(204)
}
