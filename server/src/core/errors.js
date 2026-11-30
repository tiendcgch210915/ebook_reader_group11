const defaultCodes = {
  400: 'BAD_REQUEST',
  401: 'UNAUTHORIZED',
  403: 'FORBIDDEN',
  404: 'NOT_FOUND',
  409: 'CONFLICT',
  413: 'PAYLOAD_TOO_LARGE',
  429: 'RATE_LIMITED',
  500: 'INTERNAL_ERROR',
}

// Ném lỗi có mã HTTP: throw new AppError(404, 'Không tìm thấy sách')
// Có lỗi theo trường:  throw new AppError(400, 'Dữ liệu không hợp lệ', { email: ['Email đã tồn tại'] })
export class AppError extends Error {
  constructor(status, message, errors, code = defaultCodes[status] ?? 'INTERNAL_ERROR') {
    super(message)
    this.name = 'AppError'
    this.status = status
    this.errors = errors
    this.code = code
  }
}
