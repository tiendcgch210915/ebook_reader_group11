import { useQuery } from '@tanstack/react-query'
import { apiFetch } from '../api/apiFetch.js'
import { useAuth } from './useAuth.js'

export const meQueryKey = ['auth', 'me']

export function useMe() {
  const { user } = useAuth()
  return useQuery({
    queryKey: meQueryKey,
    queryFn: ({ signal }) => apiFetch('/auth/me', { signal }),
    enabled: Boolean(user),
    retry: (failures, error) => error.status !== 401 && failures < 1,
  })
}
