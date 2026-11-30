import { AppError } from './errors.js'
import { verifyToken } from './jwt.js'

function readUser(req) {
  const header = req.headers.authorization ?? ''
  if (!header.startsWith('Bearer ')) return null
  try {
    const { id, role } = verifyToken(header.slice(7))
    return { id, role }
  } catch {
    return null
  }
}

// Có token hợp lệ thì gắn req.user; không có thì coi là Khách và cho qua.
export function optionalAuth(req, res, next) {
  req.user = readUser(req)
  next()
}

// Bắt buộc đăng nhập → 401 nếu chưa.
export function requireAuth(req, res, next) {
  req.user = readUser(req)
  if (!req.user) return next(new AppError(401, 'Cần đăng nhập'))
  next()
}

// requireRole('ADMIN') → 401 nếu chưa đăng nhập, 403 nếu sai vai trò.
export const requireRole = (role) => (req, res, next) => {
  req.user = readUser(req)
  if (!req.user) return next(new AppError(401, 'Cần đăng nhập'))
  if (req.user.role !== role) return next(new AppError(403, 'Không đủ quyền'))
  next()
}
