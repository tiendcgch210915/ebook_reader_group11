import jwt from 'jsonwebtoken'
import { config } from './config.js'

// Payload cố định: { id, role } — cả nhóm dùng chung, không đổi dạng.
export const signToken = ({ id, role }) =>
  jwt.sign({ id, role }, config.JWT_SECRET, { expiresIn: config.JWT_EXPIRES_IN })

export const verifyToken = (token) => jwt.verify(token, config.JWT_SECRET)
