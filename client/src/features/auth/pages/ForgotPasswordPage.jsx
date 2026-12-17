import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation } from '@tanstack/react-query'
import { useEffect, useId, useState } from 'react'
import { useController, useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { Link, useLocation, useNavigate } from 'react-router'
import { Button, ErrorBox, Input, Spinner, useToast } from '../../../shared/ui/index.js'
import {
  requestPasswordReset,
  resendPasswordReset,
  resetPassword as resetPasswordRequest,
} from '../api.js'
import { OtpInput } from '../components/OtpInput.jsx'
import { forgotPasswordSchema, resetPasswordSchema } from '../schemas.js'

const linkClass = 'font-medium text-indigo-700 hover:underline'

function RequestResetForm({ onSent }) {
  const { t } = useTranslation('auth')
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: '' },
  })
  const mutation = useMutation({ mutationFn: requestPasswordReset, onSuccess: onSent })

  return (
    <section className="mx-auto max-w-md space-y-5 rounded-xl border border-slate-200 bg-white p-5 sm:p-7">
      <div className="space-y-2">
        <h1 className="text-2xl font-bold">{t('forgotPassword.title')}</h1>
        <p className="text-sm text-slate-600">{t('forgotPassword.description')}</p>
      </div>
      <form
        noValidate
        className="space-y-4"
        onSubmit={handleSubmit((data) => mutation.mutate(data))}
      >
        <Input
          label={t('email')}
          type="email"
          autoComplete="email"
          error={errors.email?.message}
          {...register('email')}
        />
        {mutation.isError && <ErrorBox error={mutation.error} />}
        <Button type="submit" loading={mutation.isPending} className="w-full">
          {t('forgotPassword.sendCode')}
        </Button>
      </form>
      <Link to="/login" className={`text-sm ${linkClass}`}>
        {t('forgotPassword.backToLogin')}
      </Link>
    </section>
  )
}

function ResetPasswordForm({ challenge, onChangeEmail }) {
  const { t } = useTranslation('auth')
  const navigate = useNavigate()
  const location = useLocation()
  const toast = useToast()
  const labelId = useId()
  const errorId = useId()
  const [remaining, setRemaining] = useState(challenge.resendInSeconds)
  const [deadline, setDeadline] = useState(
    () => Date.now() + challenge.resendInSeconds * 1000,
  )
  const {
    control,
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { code: '', password: '', confirmPassword: '' },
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

  const resetMutation = useMutation({
    mutationFn: resetPasswordRequest,
    onSuccess: () => {
      toast.show(t('forgotPassword.updated'), 'success')
      navigate('/login', { replace: true, state: location.state })
    },
    onError: (error) => {
      if (error.code === 'OTP_INVALID') setValue('code', '')
    },
  })
  const resendMutation = useMutation({
    mutationFn: resendPasswordReset,
    onSuccess: ({ resendInSeconds: seconds }) => {
      resetMutation.reset()
      setValue('code', '')
      setRemaining(seconds)
      setDeadline(Date.now() + seconds * 1000)
    },
  })
  const error = resetMutation.error ?? resendMutation.error
  const isBusy = resetMutation.isPending || resendMutation.isPending
  const submit = handleSubmit(({ code, password }) => {
    resendMutation.reset()
    resetMutation.mutate({ resetId: challenge.resetId, code, password })
  })

  return (
    <section className="mx-auto max-w-md space-y-5 rounded-xl border border-slate-200 bg-white p-5 sm:p-7">
      <div className="space-y-2">
        <h1 className="text-2xl font-bold">{t('forgotPassword.codeTitle')}</h1>
        <p className="break-words text-sm text-slate-700">
          {t('forgotPassword.sentTo', { email: challenge.email })}
        </p>
        <p className="text-sm text-slate-600">{t('forgotPassword.privacyHint')}</p>
      </div>
      <form noValidate onSubmit={submit} className="space-y-4">
        <div className="space-y-2">
          <p id={labelId} className="text-sm font-medium text-slate-700">
            {t('verify.codeLabel')}
          </p>
          <OtpInput
            value={field.value}
            onChange={field.onChange}
            labelledBy={labelId}
            describedBy={fieldState.error ? errorId : undefined}
            disabled={isBusy}
            invalid={Boolean(fieldState.error) || error?.code === 'OTP_INVALID'}
          />
          {resetMutation.isPending && <Spinner size="sm" label={t('forgotPassword.verifying')} />}
          {fieldState.error && (
            <p id={errorId} role="alert" className="text-sm text-red-700">
              {t(fieldState.error.message)}
            </p>
          )}
        </div>
        <Input
          label={t('forgotPassword.newPassword')}
          type="password"
          autoComplete="new-password"
          error={errors.password?.message}
          {...register('password')}
        />
        <Input
          label={t('confirmPassword')}
          type="password"
          autoComplete="new-password"
          error={errors.confirmPassword?.message}
          {...register('confirmPassword')}
        />
        {error && <ErrorBox error={error} />}
        <Button type="submit" loading={resetMutation.isPending} disabled={isBusy} className="w-full">
          {t('forgotPassword.reset')}
        </Button>
      </form>
      <div className="flex flex-wrap items-center gap-3">
        <Button
          variant="secondary"
          loading={resendMutation.isPending}
          disabled={remaining > 0 || isBusy}
          onClick={() => resendMutation.mutate({ resetId: challenge.resetId })}
        >
          {remaining > 0
            ? t('verify.resendIn', { seconds: remaining })
            : t('verify.resend')}
        </Button>
        <button type="button" className={`text-sm ${linkClass}`} onClick={onChangeEmail}>
          {t('forgotPassword.changeEmail')}
        </button>
      </div>
    </section>
  )
}

export function ForgotPasswordPage() {
  const [challenge, setChallenge] = useState(null)
  if (!challenge) {
    return (
      <RequestResetForm
        onSent={(result, variables) =>
          setChallenge({ ...result, email: variables.email })
        }
      />
    )
  }
  return (
    <ResetPasswordForm
      challenge={challenge}
      onChangeEmail={() => setChallenge(null)}
    />
  )
}
