import { Prisma } from '../../generated/prisma/client.ts'
import { AppError } from './errors.js'

// /api/... không có route nào khớp
export function notFound(req, res, next) {
  next(new AppError(404, `Không tìm thấy: ${req.method} ${req.originalUrl}`))
}

function asAppError(err) {
  if (err instanceof AppError) return err
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') return new AppError(409, 'Dữ liệu đã tồn tại')
    if (err.code === 'P2025') return new AppError(404, 'Không tìm thấy dữ liệu')
    if (err.code === 'P2003') return new AppError(409, 'Dữ liệu liên quan không hợp lệ')
  }

  if (err.type === 'entity.parse.failed') return new AppError(400, 'JSON không hợp lệ')
  if (err.type === 'entity.too.large') return new AppError(413, 'Dữ liệu quá lớn')

  console.error('Unhandled request error', err.name)
  return new AppError(500, 'Lỗi máy chủ')
}

export function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err)
  const { status, message, code, errors } = asAppError(err)
  res.status(status).json({ message, code, errors })
}
