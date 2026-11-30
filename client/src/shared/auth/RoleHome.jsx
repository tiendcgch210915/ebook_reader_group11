import { Navigate } from 'react-router'
import { homePathFor } from './paths.js'
import { useAuth } from './useAuth.js'

export function RoleHome({ children }) {
  const { isAdmin, user } = useAuth()
  return isAdmin ? <Navigate to={homePathFor(user.role)} replace /> : children
}
