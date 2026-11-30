// Ném lỗi có mã HTTP: throw new AppError(404, 'Không tìm thấy sách')
// Có lỗi theo trường:  throw new AppError(400, 'Dữ liệu không hợp lệ', { email: ['Email đã tồn tại'] })
export class AppError extends Error {
  constructor(status, message, errors) {
    super(message)
    this.name = 'AppError'
    this.status = status
    this.errors = errors
  }
}
