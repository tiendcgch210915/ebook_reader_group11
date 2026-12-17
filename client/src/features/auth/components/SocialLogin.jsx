import { useQuery } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ErrorBox } from '../../../shared/ui/index.js'
import { fetchSocialProviders, socialLogin, useAccountMutation } from '../api.js'
import { loadScript } from '../lib/loadScript.js'

const FACEBOOK_VERSION = 'v26.0'

function GoogleButton({ clientId, onCredential }) {
  const { i18n } = useTranslation()
  const box = useRef(null)
  const latest = useRef(onCredential)
  useEffect(() => {
    latest.current = onCredential
  })

  useEffect(() => {
    const element = box.current
    let cancelled = false
    loadScript('https://accounts.google.com/gsi/client')
      .then(() => {
        if (cancelled) return
        window.google.accounts.id.initialize({
          client_id: clientId,
          callback: ({ credential }) => latest.current(credential),
        })
        window.google.accounts.id.renderButton(element, {
          type: 'standard',
          theme: 'outline',
          size: 'large',
          text: 'continue_with',
          width: Math.min(element.offsetWidth, 400),
          locale: i18n.resolvedLanguage,
        })
      })
      .catch(() => {})
    return () => {
      cancelled = true
      element.replaceChildren()
    }
  }, [clientId, i18n.resolvedLanguage])

  return <div ref={box} className="flex min-h-10 justify-center" />
}

function FacebookButton({ appId, disabled, onToken }) {
  const { t } = useTranslation('auth')
  const [ready, setReady] = useState(false)

  // Nạp SDK ngay khi hiện trang: FB.login phải chạy trực tiếp trong lúc bấm, nếu không trình duyệt chặn popup.
  useEffect(() => {
    let cancelled = false
    loadScript('https://connect.facebook.net/en_US/sdk.js')
      .then(() => {
        window.FB.init({ appId, cookie: false, xfbml: false, version: FACEBOOK_VERSION })
        if (!cancelled) setReady(true)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [appId])

  function handleClick() {
    window.FB.login(
      ({ authResponse }) => {
        if (authResponse?.accessToken) onToken(authResponse.accessToken)
      },
      { scope: 'public_profile,email' },
    )
  }

  return (
    <button
      type="button"
      disabled={!ready || disabled}
      onClick={handleClick}
      className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#1877F2] px-4 text-sm font-medium text-white transition hover:bg-[#166fe5] disabled:cursor-not-allowed disabled:opacity-50"
    >
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor" aria-hidden="true">
        <path d="M24 12.07C24 5.4 18.63 0 12 0S0 5.4 0 12.07C0 18.1 4.39 23.1 10.13 24v-8.44H7.08v-3.49h3.05V9.41c0-3.02 1.79-4.69 4.53-4.69 1.31 0 2.69.24 2.69.24v2.97h-1.52c-1.49 0-1.96.93-1.96 1.88v2.26h3.33l-.53 3.49h-2.8V24C19.61 23.1 24 18.1 24 12.07z" />
      </svg>
      {t('social.facebook')}
    </button>
  )
}

// Hai nút "Tiếp tục với Google / Facebook". Server chưa cấu hình nhà cung cấp nào thì không hiện gì.
export function SocialLogin() {
  const { t } = useTranslation('auth')
  const { data: providers } = useQuery({
    queryKey: ['auth', 'providers'],
    queryFn: fetchSocialProviders,
    staleTime: Infinity,
  })
  const { mutation } = useAccountMutation(socialLogin)
  if (!providers?.google && !providers?.facebook) return null

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3 text-xs text-slate-500">
        <span className="h-px flex-1 bg-slate-200" />
        {t('social.or')}
        <span className="h-px flex-1 bg-slate-200" />
      </div>
      {providers.google && (
        <GoogleButton
          clientId={providers.google}
          onCredential={(credential) => mutation.mutate({ provider: 'google', credential })}
        />
      )}
      {providers.facebook && (
        <FacebookButton
          appId={providers.facebook}
          disabled={mutation.isPending}
          onToken={(accessToken) => mutation.mutate({ provider: 'facebook', accessToken })}
        />
      )}
      {mutation.isError && <ErrorBox error={mutation.error} />}
    </div>
  )
}