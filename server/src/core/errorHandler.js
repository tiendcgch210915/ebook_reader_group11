import { Prisma } from '../../generated/prisma/client.ts'
import { AppError } from './errors.js'

// /api/... không có route nào khớp
export function notFound(req, res) {
  res.status(404).json({ message: `Không tìm thấy: ${req.method} ${req.originalUrl}` })
}

// Mọi lỗi đi qua đây → luôn trả { message, errors? } kèm đúng mã HTTP
export function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err)

  if (err instanceof AppError) {
    return res.status(err.status).json({
      message: err.message,
      ...(err.errors && { errors: err.errors }),
    })
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') return res.status(409).json({ message: 'Dữ liệu đã tồn tại' })
    if (err.code === 'P2025') return res.status(404).json({ message: 'Không tìm thấy dữ liệu' })
    if (err.code === 'P2003')
      return res.status(409).json({ message: 'Dữ liệu liên quan không hợp lệ' })
  }

  if (err.type === 'entity.parse.failed')
    return res.status(400).json({ message: 'JSON không hợp lệ' })
  if (err.type === 'entity.too.large') return res.status(413).json({ message: 'Dữ liệu quá lớn' })

  console.error(err)
  res.status(500).json({ message: 'Lỗi máy chủ' })
}
