import { useMutation } from '@tanstack/react-query'
import { useLocation, useNavigate } from 'react-router'
import { apiFetch } from '../../shared/api/apiFetch.js'
import { homePathFor, safeReturnTo } from '../../shared/auth/paths.js'
import { useAuth } from '../../shared/auth/useAuth.js'
import i18n from '../../shared/i18n/index.js'

export function loginAccount({ email, password }) {
  return apiFetch('/auth/login', { method: 'POST', body: { email, password } })
}

export function registerAccount({ email, password, name }) {
  const language = i18n.resolvedLanguage === 'en' ? 'en' : 'vi'
  return apiFetch('/auth/register', { method: 'POST', body: { email, password, name, language } })
}

export function verifyEmail({ pendingId, code }) {
  return apiFetch('/auth/verify-email', { method: 'POST', body: { pendingId, code } })
}

export function resendOtp({ pendingId }) {
  return apiFetch('/auth/resend-otp', { method: 'POST', body: { pendingId } })
}

export function fetchSocialProviders() {
  return apiFetch('/auth/providers')
}

// payload: { provider: 'google', credential } hoặc { provider: 'facebook', accessToken }
export function socialLogin({ provider, ...payload }) {
  return apiFetch(`/auth/${provider}`, { method: 'POST', body: payload })
}

export function useAccountMutation(action, onError) {
  const { user, login } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const returnTo = safeReturnTo(location.state?.from)
  const mutation = useMutation({
    mutationFn: action,
    onError,
    onSuccess: ({ token, user }) => {
      login(token)
      navigate(returnTo ?? homePathFor(user.role), { replace: true })
    },
  })
  return {
    mutation,
    state: location.state,
    redirectTo: user && (returnTo ?? homePathFor(user.role)),
  }
}