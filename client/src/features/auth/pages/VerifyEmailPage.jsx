import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation } from '@tanstack/react-query'
import { useEffect, useId, useState } from 'react'
import { useController, useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { Link, Navigate, useLocation, useNavigate } from 'react-router'
import { homePathFor, safeReturnTo } from '../../../shared/auth/paths.js'
import { useAuth } from '../../../shared/auth/useAuth.js'
import { getErrorMessage } from '../../../shared/i18n/getErrorMessage.js'
import { Button, Spinner, useToast } from '../../../shared/ui/index.js'
import { resendOtp, verifyEmail } from '../api.js'
import { OtpInput } from '../components/OtpInput.jsx'
import { verifyEmailSchema } from '../schemas.js'

const linkClass = 'font-medium text-indigo-700 hover:underline'

function VerifyEmailForm({ pendingId, email, resendInSeconds, from }) {
  const { t } = useTranslation('auth')
  const { login } = useAuth()
  const navigate = useNavigate()
  const toast = useToast()
  const labelId = useId()
  const errorId = useId()
  const [remaining, setRemaining] = useState(resendInSeconds)
  const [deadline, setDeadline] = useState(() => Date.now() + resendInSeconds * 1000)
  const [inputVersion, setInputVersion] = useState(0)
  const { control, handleSubmit, reset } = useForm({
    resolver: zodResolver(verifyEmailSchema),
    defaultValues: { code: '' },
  })
  const { field, fieldState } = useController({ control, name: 'code' })

  useEffect(() => {
    const timer = window.setInterval(() => {
      const seconds = Math.max(0, Math.ceil((deadline - Date.now()) / 1000))
      setRemaining(seconds)
      if (seconds === 0) window.clearInterval(timer)
    }, 250)
    return () => window.clearInterval(timer)
  }, [deadline])

  function clearCode() {
    reset({ code: '' })
    setInputVersion((version) => version + 1)
  }

  const verification = useMutation({
    mutationFn: verifyEmail,
    onSuccess: ({ token, user }) => {
      login(token)
      navigate(safeReturnTo(from) ?? homePathFor(user.role), { replace: true })
    },
    onError: (error) => {
      if (error.code === 'OTP_INVALID') clearCode()
    },
  })
  const resend = useMutation({
    mutationFn: resendOtp,
    onSuccess: ({ resendInSeconds: seconds }) => {
      verification.reset()
      clearCode()
      setRemaining(seconds)
      setDeadline(Date.now() + seconds * 1000)
      toast.show(t('verify.resent'), 'success')
    },
  })

  const error = resend.error ?? verification.error
  const expiredSignup = error?.code === 'SIGNUP_EXPIRED'
  const takenEmail = error?.code === 'EMAIL_TAKEN'
  const needsResend = ['OTP_EXPIRED', 'OTP_TOO_MANY_ATTEMPTS'].includes(verification.error?.code)
  const isBusy = verification.isPending || resend.isPending
  const blocked = expiredSignup || takenEmail
  const invalidCode =
    Boolean(fieldState.error) || verification.error?.code === 'OTP_INVALID' || needsResend
  const submit = handleSubmit(({ code }) => {
    if (isBusy || blocked || needsResend) return
    resend.reset()
    verification.mutate({ pendingId, code })
  })

  return (
    <section className="mx-auto max-w-md space-y-5 rounded-xl border border-slate-200 bg-white p-4 sm:p-7">
      <div className="space-y-2">
        <h1 className="text-2xl font-bold">{t('verify.title')}</h1>
        <p className="text-sm break-words text-slate-700">{t('verify.sentTo', { email })}</p>
        <p className="text-sm text-slate-600">{t('verify.spamHint')}</p>
      </div>
      <form noValidate onSubmit={submit} className="space-y-2">
        <p id={labelId} className="text-sm font-medium text-slate-700">
          {t('verify.codeLabel')}
        </p>
        <OtpInput
          key={inputVersion}
          value={field.value}
          onChange={field.onChange}
          onComplete={() => void submit()}
          labelledBy={labelId}
          describedBy={error || fieldState.error ? errorId : undefined}
          disabled={isBusy || blocked || needsResend}
          invalid={invalidCode}
          focusFirst={inputVersion > 0}
        />
        {verification.isPending && <Spinner size="sm" label={t('verify.verifying')} />}
        {(error || fieldState.error) && (
          <div
            id={errorId}
            role="alert"
            className={
              blocked
                ? 'space-y-1 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700'
                : 'text-sm text-red-700'
            }
          >
            <p>{error ? getErrorMessage(error) : t(fieldState.error.message)}</p>
            {expiredSignup && (
              <Link to="/register" state={{ from }} replace className={linkClass}>
                {t('verify.registerAgain')}
              </Link>
            )}
            {takenEmail && (
              <Link to="/login" state={{ from }} replace className={linkClass}>
                {t('login')}
              </Link>
            )}
          </div>
        )}
      </form>
      {!blocked && (
        <div className="flex flex-wrap items-center gap-3">
          <Button
            variant={needsResend ? 'primary' : 'secondary'}
            loading={resend.isPending}
            disabled={remaining > 0 || isBusy}
            onClick={() => resend.mutate({ pendingId })}
          >
            {remaining > 0 ? t('verify.resendIn', { seconds: remaining }) : t('verify.resend')}
          </Button>
          <Link to="/register" state={{ from }} replace className={`text-sm ${linkClass}`}>
            {t('verify.wrongEmail')}
          </Link>
        </div>
      )}
    </section>
  )
}

export function VerifyEmailPage() {
  const { user } = useAuth()
  const { state } = useLocation()
  if (user) return <Navigate to={safeReturnTo(state?.from) ?? homePathFor(user.role)} replace />
  if (!state?.pendingId || !state.email || !Number.isInteger(state.resendInSeconds)) {
    return <Navigate to="/register" replace />
  }
  const { pendingId, email, resendInSeconds, from } = state
  return (
    <VerifyEmailForm
      key={pendingId}
      pendingId={pendingId}
      email={email}
      resendInSeconds={resendInSeconds}
      from={from}
    />
  )
}
