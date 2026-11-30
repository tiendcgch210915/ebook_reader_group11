import * as service from './health.service.js'

// Controller: đọc req, gọi service, trả res. Lỗi bất đồng bộ tự chuyển sang middleware lỗi (Express 5).
export async function getHealth(req, res) {
  res.json(await service.check())
}

export function getWhoAmI(req, res) {
  res.json({ user: req.user })
}

export function postEcho(req, res) {
  res.status(201).json({ echo: req.valid.body.message })
}
